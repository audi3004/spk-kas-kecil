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
];
const snapshot = (row) =>
  Object.fromEntries(factKeys.map((key) => [key, row[key]]));
function createRequestService(repo) {
  const fail = (status, code, message) => {
    throw new AppError(status, code, message);
  };
  const writer = (user) => {
    if (!['PEMOHON', 'ADMINISTRATOR'].includes(user.role))
      fail(
        403,
        'FORBIDDEN',
        'Anda tidak dapat membuat atau mengubah permohonan.',
      );
  };
  const reviewer = (user) => {
    if (!['KEUANGAN', 'ADMINISTRATOR'].includes(user.role))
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
    if (!row || (row.userId !== user.id && (own || user.role === 'PEMOHON')))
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
        snapshot: { ...snapshot(row), ...(before ? { before } : {}) },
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
        await repo.update(
          row,
          {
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
      await repo.update(
        row,
        { ...fields, revision: oldRevision + 1 },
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
    options: () => repo.options(),
    get: (id, user) => get(id, user),
    async list(q, user) {
      if (q.scope === 'all' || q.view === 'approval') reviewer(user);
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
        return repo.create(
          {
            ...data,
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
      return repo.transaction(async (transaction) => {
        const row = await get(id, user, transaction);
        revision(row, data.revision);
        const changes = {
          ...(data.impact !== undefined ? { impact: data.impact } : {}),
          ...(data.substitute !== undefined
            ? { substitute: data.substitute }
            : {}),
        };
        const changed = Object.entries(changes).some(
          ([key, value]) => row[key] !== value,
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
