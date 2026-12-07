const { randomUUID } = require('node:crypto');
const { AppError } = require('../utils/errors');
const {
  CRITERIA,
  METHOD,
  SCALE,
  FuzzyAhpError,
  selectedCriteria,
  questions,
  validateAnswers,
  calculate,
} = require('../domain/fuzzyAhp');
const { DEFAULT_PRESET } = require('../domain/defaultWeightModel');
const codes = (row) => row.criteria.map((c) => c.code);
const dto = (row) => {
  if (!row) return null;
  const value = row.toJSON ? row.toJSON() : row;
  return {
    ...value,
    criteriaCodes: codes(value),
    questions: questions(codes(value)),
    editable: value.status === 'DRAFT' && !value.publishedAt,
  };
};
function createWeightModelService(repo) {
  const requireRow = (row) => {
    if (!row)
      throw new AppError(
        404,
        'WEIGHT_MODEL_NOT_FOUND',
        'Model bobot tidak ditemukan.',
      );
    return row;
  };
  const checkRevision = (row, revision) => {
    if (row.revision !== revision)
      throw new AppError(
        409,
        'MODEL_CHANGED',
        'Model sudah berubah. Muat ulang sebelum melanjutkan.',
      );
  };
  const editable = (row) => {
    if (row.publishedAt || row.status !== 'DRAFT')
      throw new AppError(
        409,
        'MODEL_IMMUTABLE',
        'Model yang pernah aktif tidak dapat diedit. Buat versi draft baru.',
      );
  };
  const currentMethod = (row) => {
    if (row.methodVersion !== METHOD.id)
      throw new AppError(
        409,
        'METHOD_VERSION_UNSUPPORTED',
        'Skala TFN model ini sudah lama. Buat versi draft baru, hitung ulang, lalu aktifkan untuk memakai skala terbaru.',
      );
  };
  const run =
    (fn) =>
    async (...args) => {
      try {
        return await fn(...args);
      } catch (e) {
        if (e.name === 'SequelizeForeignKeyConstraintError')
          throw new AppError(
            409,
            'MODEL_REFERENCE_CONFLICT',
            'Model asal sudah dihapus atau model masih dirujuk. Muat ulang data.',
          );
        if (e instanceof FuzzyAhpError)
          throw new AppError(422, e.code, e.message);
        throw e;
      }
    };
  async function newModel(data, userId, parentId = null, answers = []) {
    return repo.transaction(async (transaction) => {
      const state = await repo.lockState(transaction);
      if (!state)
        throw new AppError(
          503,
          'MODEL_STATE_UNAVAILABLE',
          'State model belum tersedia. Jalankan migration.',
        );
      const criteria = selectedCriteria(data.criteriaCodes);
      validateAnswers(data.criteriaCodes, answers);
      const model = await repo.create(
        {
          id: randomUUID(),
          version: state.nextVersion,
          name: data.name,
          criteria,
          answers,
          result: null,
          methodVersion: METHOD.id,
          status: 'DRAFT',
          revision: 0,
          parentId,
          createdBy: userId,
          updatedBy: userId,
        },
        transaction,
      );
      await repo.updateState(
        state,
        { nextVersion: state.nextVersion + 1 },
        transaction,
      );
      return dto(model);
    });
  }
  return {
    options: () => ({
      criteria: CRITERIA,
      method: METHOD,
      scale: SCALE,
      defaultPreset: DEFAULT_PRESET,
    }),
    list: run(async (query) => {
      const { rows, count } = await repo.list(query);
      return {
        data: rows.map((row) => {
          const v = dto(row);
          return {
            id: v.id,
            version: v.version,
            name: v.name,
            status: v.status,
            revision: v.revision,
            editable: v.editable,
            criteria: v.criteria,
            answered: v.answers.length,
            questionCount: v.questions.length,
            cr: v.result?.consistency.cr ?? null,
            publishedAt: v.publishedAt,
            createdAt: v.createdAt,
            updatedAt: v.updatedAt,
          };
        }),
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total: count,
          totalPages: Math.ceil(count / query.pageSize),
        },
      };
    }),
    get: run(async (id) => dto(requireRow(await repo.get(id)))),
    active: run(async () => dto(await repo.active())),
    create: run((data, userId) => newModel(data, userId)),
    clone: run(async (id, data, userId) => {
      const parent = requireRow(await repo.get(id));
      return newModel(
        {
          name: data.name || parent.name.slice(0, 110) + ' (salinan)',
          criteriaCodes: codes(parent),
        },
        userId,
        parent.id,
        parent.answers,
      );
    }),
    remove: run((id, revision) =>
      repo.transaction(async (transaction) => {
        const state = await repo.lockState(transaction);
        if (!state)
          throw new AppError(
            503,
            'MODEL_STATE_UNAVAILABLE',
            'State model belum tersedia.',
          );
        const row = requireRow(await repo.get(id, transaction, true));
        checkRevision(row, revision);
        if (
          row.status !== 'DRAFT' ||
          row.publishedAt ||
          state.activeModelId === id
        )
          throw new AppError(
            409,
            'DRAFT_DELETE_ONLY',
            'Hanya draft yang belum pernah aktif yang dapat dihapus.',
          );
        if (await repo.children(id, transaction))
          throw new AppError(
            409,
            'MODEL_HAS_DERIVATIVES',
            'Draft masih dirujuk model turunan. Hapus draft turunannya terlebih dahulu.',
          );
        await repo.remove(row, transaction);
      }),
    ),
    save: run((id, data, userId) =>
      repo.transaction(async (transaction) => {
        const row = requireRow(await repo.get(id, transaction, true));
        checkRevision(row, data.revision);
        editable(row);
        currentMethod(row);
        validateAnswers(data.criteriaCodes, data.answers);
        await repo.update(
          row,
          {
            name: data.name,
            criteria: selectedCriteria(data.criteriaCodes),
            answers: data.answers,
            result: null,
            revision: row.revision + 1,
            updatedBy: userId,
          },
          transaction,
        );
        return dto(row);
      }),
    ),
    calculate: run((id, revision, userId) =>
      repo.transaction(async (transaction) => {
        const row = requireRow(await repo.get(id, transaction, true));
        checkRevision(row, revision);
        editable(row);
        currentMethod(row);
        const result = calculate(codes(row), row.answers);
        await repo.update(
          row,
          { result, revision: row.revision + 1, updatedBy: userId },
          transaction,
        );
        return dto(row);
      }),
    ),
    activate: run((id, revision, userId) =>
      repo.transaction(async (transaction) => {
        const state = await repo.lockState(transaction);
        if (!state)
          throw new AppError(
            503,
            'MODEL_STATE_UNAVAILABLE',
            'State model belum tersedia.',
          );
        const row = requireRow(await repo.get(id, transaction, true));
        checkRevision(row, revision);
        currentMethod(row);
        const result = calculate(codes(row), row.answers);
        if (!result.consistency.consistent)
          throw new AppError(
            422,
            'MODEL_INCONSISTENT',
            'CR melebihi 0,10. Perbaiki jawaban sebelum mengaktifkan model.',
          );
        if (state.activeModelId === id) return dto(row);
        const now = new Date();
        if (state.activeModelId) {
          const previous = await repo.get(
            state.activeModelId,
            transaction,
            true,
          );
          if (previous)
            await repo.update(
              previous,
              {
                status: 'INACTIVE',
                deactivatedAt: now,
                updatedBy: userId,
                revision: previous.revision + 1,
              },
              transaction,
            );
        }
        await repo.update(
          row,
          {
            status: 'ACTIVE',
            publishedAt: row.publishedAt || now,
            activatedAt: now,
            deactivatedAt: null,
            ...(!row.publishedAt ? { result } : {}),
            revision: row.revision + 1,
            updatedBy: userId,
          },
          transaction,
        );
        await repo.updateState(state, { activeModelId: id }, transaction);
        return dto(row);
      }),
    ),
    deactivate: run((id, revision, userId) =>
      repo.transaction(async (transaction) => {
        const state = await repo.lockState(transaction);
        if (!state)
          throw new AppError(
            503,
            'MODEL_STATE_UNAVAILABLE',
            'State model belum tersedia.',
          );
        const row = requireRow(await repo.get(id, transaction, true));
        checkRevision(row, revision);
        if (state.activeModelId !== id) {
          if (row.status === 'DRAFT')
            throw new AppError(409, 'MODEL_NOT_ACTIVE', 'Draft belum aktif.');
          return dto(row);
        }
        await repo.update(
          row,
          {
            status: 'INACTIVE',
            deactivatedAt: new Date(),
            revision: row.revision + 1,
            updatedBy: userId,
          },
          transaction,
        );
        await repo.updateState(state, { activeModelId: null }, transaction);
        return dto(row);
      }),
    ),
  };
}
module.exports = { createWeightModelService };
