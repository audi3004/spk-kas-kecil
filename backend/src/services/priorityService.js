const { randomUUID } = require('node:crypto');
const { AppError } = require('../utils/errors');
const { hasMenu } = require('../config/permissions');
const { calculate, METHOD, FuzzyAhpError } = require('../domain/fuzzyAhp');
const { rankCandidates, validateSettings } = require('../domain/priority');
const { calendar, addMoney } = require('../domain/dashboard');
const plain = (v) => JSON.parse(JSON.stringify(v.toJSON ? v.toJSON() : v));
function createPriorityService(repo, now = () => new Date()) {
  const guard = (user) => {
    if (!hasMenu(user, 'priorities'))
      throw new AppError(
        403,
        'FORBIDDEN',
        'Prioritas Pengajuan tidak diizinkan.',
      );
  };
  function model(row) {
    if (!row)
      throw new AppError(
        409,
        'NO_ACTIVE_MODEL',
        'Belum ada model bobot aktif. Minta pengelola mengaktifkan model terlebih dahulu.',
      );
    const value = plain(row);
    if (value.methodVersion !== METHOD.id)
      throw new AppError(
        409,
        'METHOD_VERSION_UNSUPPORTED',
        'Model aktif memakai skala TFN lama. Buat versi draft baru, hitung ulang, lalu aktifkan sebelum menghitung prioritas baru.',
      );
    if (value.status !== 'ACTIVE')
      throw new AppError(
        409,
        'INVALID_ACTIVE_MODEL',
        'Versi metode/model aktif tidak sesuai.',
      );
    let result;
    try {
      result = calculate(
        value.criteria.map((c) => c.code),
        value.answers,
      );
    } catch (e) {
      if (e instanceof FuzzyAhpError)
        throw new AppError(409, e.code, e.message);
      throw e;
    }
    if (!result.consistency.consistent)
      throw new AppError(
        409,
        'INCONSISTENT_MODEL',
        'Model aktif tidak memenuhi konsistensi.',
      );
    return {
      id: value.id,
      name: value.name,
      version: value.version,
      methodVersion: value.methodVersion,
      criteria: value.criteria,
      answers: value.answers,
      result,
    };
  }
  return {
    async options(user) {
      guard(user);
      return repo.transaction(async (transaction) => {
        const choices = await repo.options(transaction);
        let activeModel = null,
          configurationError = '';
        let criteria = plainArray(await repo.criteria(transaction));
        try {
          activeModel = model(await repo.active(transaction));
          validateSettings(activeModel.result.weights, criteria);
        } catch (e) {
          if (!(e instanceof AppError)) throw e;
          configurationError = e.message;
        }
        return {
          ...choices,
          businessDate: calendar(now()).today,
          activeModel: activeModel
            ? {
                id: activeModel.id,
                name: activeModel.name,
                version: activeModel.version,
                weights: activeModel.result.weights,
                timeBasis: criteria.find((c) => c.code === 'C2')?.timeBasis,
              }
            : null,
          configurationError,
          canCalculate: !configurationError,
        };
      });
    },
    async create(data, user) {
      guard(user);
      return repo.transaction(async (transaction) => {
        const activeModel = model(await repo.active(transaction)),
          criteria = plainArray(await repo.criteria(transaction));
        validateSettings(activeModel.result.weights, criteria);
        const found = await repo.candidates(data, transaction);
        if (found.tooMany)
          throw new AppError(
            422,
            'TOO_MANY_CANDIDATES',
            'Maksimal 500 kandidat per perhitungan. Persempit filter.',
          );
        if (!found.items.length)
          throw new AppError(
            422,
            'NO_CANDIDATES',
            'Tidak ada permohonan berstatus valid dalam filter ini.',
          );
        const candidates = found.items.map((item) => {
          const value = plain(item.request);
          value.submittedDate = value.submittedAt
            ? calendar(new Date(value.submittedAt)).today
            : null;
          return {
            request: value,
            verification: item.verification ? plain(item.verification) : null,
          };
        });
        const result = rankCandidates({
          candidates,
          weights: activeModel.result.weights,
          criteria,
          referenceDate: data.referenceDate,
          overduePolicy: data.overduePolicy,
        });
        const totalAmount = addMoney(
          result.ranked.map((row) => row.request.amount),
        );
        const batch = await repo.create(
          {
            id: randomUUID(),
            name: data.name,
            referenceDate: data.referenceDate,
            overduePolicy: data.overduePolicy,
            modelId: activeModel.id,
            modelVersion: activeModel.version,
            candidateCount: candidates.length,
            rankedCount: result.ranked.length,
            excludedCount: result.excluded.length,
            totalAmount,
            createdBy: user.id,
            createdByName: user.name,
            createdAt: now(),
            snapshot: {
              ...result,
              filters: data,
              model: activeModel,
              ratingCriteria: criteria,
              referenceDate: data.referenceDate,
              overduePolicy: data.overduePolicy,
              totalAmount,
            },
          },
          transaction,
        );
        return batch;
      });
    },
    async get(id, user) {
      guard(user);
      const value = await repo.get(id);
      if (!value)
        throw new AppError(
          404,
          'BATCH_NOT_FOUND',
          'Riwayat prioritas tidak ditemukan.',
        );
      return value;
    },
    async list(query, user) {
      guard(user);
      const { rows, count } = await repo.list(query);
      return {
        data: rows,
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total: count,
          totalPages: Math.ceil(count / query.pageSize),
        },
      };
    },
  };
}
const plainArray = (rows) => rows.map(plain);
module.exports = { createPriorityService };
