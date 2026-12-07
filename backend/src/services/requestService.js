const {
  hasMenu,
  canReadAll,
  canCreate,
  canCheck,
  canApprove,
} = require('../config/permissions');
const { randomUUID } = require('node:crypto');
const { AppError } = require('../utils/errors');
const { reviewTransition } = require('../domain/requestWorkflow');
const factKeys = [
  'name',
  'divisionId',
  'transactionTypeId',
  'amount',
  'neededDate',
  'activity',
  'impact',
  'substitute',
  'impactRuleId',
  'substituteRuleId',
  'impactSelection',
  'substituteSelection',
];
const snapshot = (row) =>
  Object.fromEntries(factKeys.map((key) => [key, row[key]]));
function createRequestService(repo) {
  const fail = (status, code, message) => {
    throw new AppError(status, code, message);
  };
  const writer = (user) => {
    if (!canCreate(user))
      fail(
        403,
        'FORBIDDEN',
        'Anda tidak dapat membuat atau mengubah permohonan.',
      );
  };
  const reviewer = (user) => {
    if (!hasMenu(user, 'approvals'))
      fail(
        403,
        'FORBIDDEN',
        'Pemeriksaan hanya untuk Keuangan dan Administrator.',
      );
  };
  const revision = (row, value) => {
    if (row.revision !== value)
      fail(
        409,
        'REQUEST_CHANGED',
        'Data telah berubah. Muat ulang permohonan.',
      );
  };
  async function get(id, user, transaction, own = false) {
    const row = await repo.find(id, transaction);
    if (!row || (row.userId !== user.id && (own || !canReadAll(user))))
      fail(404, 'REQUEST_NOT_FOUND', 'Permohonan tidak ditemukan.');
    return row;
  }
  async function master(data, transaction) {
    const type = await repo.transactionType(
      data.transactionTypeId,
      transaction,
    );
    if (!type || type.divisionId !== data.divisionId)
      fail(
        422,
        'INVALID_TRANSACTION_TYPE',
        'Jenis transaksi harus sesuai divisi/bagian.',
      );
  }
  async function selections(data, transaction) {
    const impact = await repo.condition('C3', data.impactRuleId, transaction);
    const substitute = await repo.condition(
      'C5',
      data.substituteRuleId,
      transaction,
    );
    if (!impact || !substitute)
      fail(
        422,
        'INVALID_CONDITION',
        'Pilih dampak dan kondisi pengganti yang masih aktif pada master. Muat ulang pilihan.',
      );
    return {
      impactRuleId: impact.id,
      substituteRuleId: substitute.id,
      impactSelection: impact,
      substituteSelection: substitute,
      impact: impact.label,
      substitute: substitute.label,
    };
  }
  async function event(
    row,
    user,
    action,
    fromStatus,
    note,
    before,
    transaction,
  ) {
    await repo.recordEvent(
      {
        id: randomUUID(),
        requestId: row.id,
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action,
        fromStatus,
        toStatus: row.status,
        revision: row.revision,
        note,
        snapshot: {
          ...snapshot(row),
          performedAs: user.approvalStage || null,
          ...(before ? { before } : {}),
        },
        createdAt: new Date(),
      },
      transaction,
    );
  }
  async function mutate(id, data, user, action) {
    writer(user);
    return repo.transaction(async (transaction) => {
      const row = await get(id, user, transaction, true);
      revision(row, data.revision);
      if (
        !['DRAFT', 'RETURNED'].includes(row.status) ||
        (action === 'remove' && row.status !== 'DRAFT')
      )
        fail(
          409,
          'REQUEST_LOCKED',
          'Hanya draf atau permohonan yang dikembalikan dapat diperbaiki. Penghapusan khusus draf.',
        );
      if (action === 'remove') {
        await repo.remove(row, transaction);
        return;
      }
      const before = snapshot(row),
        fromStatus = row.status;
      if (action === 'submit') {
        await master(row, transaction);
        const selected = await selections(row, transaction);
        await repo.update(
          row,
          {
            ...selected,
            status: 'SUBMITTED',
            submittedAt: new Date(),
            revision: row.revision + 1,
          },
          transaction,
        );
        await event(
          row,
          user,
          fromStatus === 'RETURNED' ? 'RESUBMIT' : 'SUBMIT',
          fromStatus,
          '',
          before,
          transaction,
        );
        return row;
      }
      await master(data, transaction);
      const { revision: oldRevision, ...fields } = data;
      const selected = await selections(fields, transaction);
      await repo.update(
        row,
        { ...fields, ...selected, revision: oldRevision + 1 },
        transaction,
      );
      if (fromStatus === 'RETURNED')
        await event(
          row,
          user,
          'CORRECT',
          fromStatus,
          'Perbaikan data oleh pemohon.',
          before,
          transaction,
        );
      return row;
    });
  }
  return {
    options: async () => ({
      ...(await repo.options()),
      ...(await repo.conditionChoices()),
    }),
    get: (id, user) => get(id, user),
    async list(q, user) {
      if (q.scope === 'all' && !canReadAll(user))
        fail(403, 'FORBIDDEN', 'Anda hanya dapat membaca permohonan sendiri.');
      if (q.view === 'approval') reviewer(user);
      if (q.view === 'approval' && q.status === 'DRAFT')
        fail(422, 'INVALID_STATUS', 'Draf belum masuk antrean approval.');
      const { rows, count } = await repo.list({
        ...q,
        userId: q.scope === 'all' || q.view === 'approval' ? null : user.id,
      });
      return {
        data: rows,
        meta: {
          page: q.page,
          pageSize: q.pageSize,
          total: count,
          totalPages: Math.ceil(count / q.pageSize),
        },
      };
    },
    async create(data, user) {
      writer(user);
      return repo.transaction(async (transaction) => {
        await master(data, transaction);
        const selected = await selections(data, transaction);
        return repo.create(
          {
            ...data,
            ...selected,
            id: randomUUID(),
            userId: user.id,
            status: 'DRAFT',
            revision: 0,
          },
          transaction,
        );
      });
    },
    update: (id, data, user) => mutate(id, data, user, 'update'),
    submit: (id, data, user) => mutate(id, data, user, 'submit'),
    remove: (id, data, user) => mutate(id, data, user, 'remove'),
    async review(id, data, user) {
      reviewer(user);
      const decision = ['APPROVE', 'REJECT'].includes(data.action);
      if (decision ? !canApprove(user) : !canCheck(user))
        fail(
          403,
          'STAGE_FORBIDDEN',
          decision
            ? 'Keputusan hanya dapat dilakukan Approver.'
            : 'Pemeriksaan dan koreksi hanya dapat dilakukan Checker.',
        );
      if (
        decision &&
        (data.impactRuleId !== undefined || data.substituteRuleId !== undefined)
      )
        fail(
          422,
          'DECISION_READ_ONLY',
          'Approver tidak dapat mengubah kriteria.',
        );
      return repo.transaction(async (transaction) => {
        const row = await get(id, user, transaction);
        revision(row, data.revision);
        if (decision) {
          if (row.status !== 'VERIFIED')
            fail(
              409,
              'CHECK_REQUIRED',
              'Permohonan harus diverifikasi Checker sebelum keputusan.',
            );
          const checker = await repo.lastVerifier(row.id, transaction);
          if (!checker || checker.snapshot?.performedAs !== 'CHECKER')
            fail(
              409,
              'CHECK_REQUIRED',
              'Belum ada riwayat verifikasi. Minta Checker memverifikasi kembali.',
            );
          if (checker.actorId === user.id)
            fail(
              409,
              'SELF_APPROVAL_PROTECTED',
              'Checker dan Approver harus pengguna yang berbeda.',
            );
        }
        let changes = {};
        const hasSelections =
          data.impactRuleId !== undefined ||
          data.substituteRuleId !== undefined;
        if (decision) {
          if (
            hasSelections &&
            ((data.impactRuleId !== undefined &&
              data.impactRuleId !== row.impactRuleId) ||
              (data.substituteRuleId !== undefined &&
                data.substituteRuleId !== row.substituteRuleId))
          )
            fail(
              409,
              'REVERIFY_REQUIRED',
              'Simpan pilihan dan verifikasi kembali sebelum menyetujui.',
            );
          if (!row.impactSelection || !row.substituteSelection)
            fail(
              409,
              'REVERIFY_REQUIRED',
              'Lengkapi pilihan kondisi dan verifikasi kembali sebelum menyetujui.',
            );
        } else if (
          hasSelections ||
          ['VERIFY', 'UPDATE_REVIEW'].includes(data.action)
        ) {
          changes = await selections(
            {
              impactRuleId: data.impactRuleId || row.impactRuleId,
              substituteRuleId: data.substituteRuleId || row.substituteRuleId,
            },
            transaction,
          );
        }
        const changed = Object.entries(changes).some(
          ([key, value]) => JSON.stringify(row[key]) !== JSON.stringify(value),
        );
        const status = reviewTransition(row.status, data.action, changed),
          fromStatus = row.status,
          before = snapshot(row);
        await repo.update(
          row,
          { ...changes, status, revision: row.revision + 1 },
          transaction,
        );
        await event(
          row,
          user,
          data.action,
          fromStatus,
          data.note,
          before,
          transaction,
        );
        return row;
      });
    },
  };
}
module.exports = { createRequestService };
