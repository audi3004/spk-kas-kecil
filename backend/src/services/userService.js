const { randomUUID } = require('node:crypto');
const bcrypt = require('bcrypt');
const { AppError } = require('../utils/errors');
const { catalog, hasMenu } = require('../config/permissions');
const profile = (row) => ({
  id: row.id,
  username: row.username,
  name: row.name,
  roleCode: row.roleCode,
  active: Boolean(row.active),
  revision: row.revision,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});
function createUserService(repo) {
  const run =
    (fn) =>
    async (...args) => {
      try {
        return await fn(...args);
      } catch (e) {
        if (e.name === 'SequelizeUniqueConstraintError')
          throw new AppError(
            409,
            'USERNAME_EXISTS',
            'Username sudah digunakan.',
          );
        throw e;
      }
    };
  const requireUser = (row) => {
    if (!row)
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    return row;
  };
  const checkRevision = (row, revision) => {
    if (row.revision !== revision)
      throw new AppError(
        409,
        'USER_CHANGED',
        'Data pengguna sudah berubah. Muat ulang sebelum menyimpan.',
      );
  };
  async function actorGuard(actorId, transaction) {
    if (!(await repo.lockAdminRole(transaction)))
      throw new AppError(
        503,
        'ROLE_UNAVAILABLE',
        'Role Administrator belum tersedia.',
      );
    const actor = await repo.get(actorId, transaction, true);
    if (
      !actor?.active ||
      !hasMenu(
        {
          Role: await repo.findRole(actor.roleCode, transaction),
          roleCode: actor.roleCode,
        },
        'users',
      )
    )
      throw new AppError(
        403,
        'FORBIDDEN',
        'Akses Administrator sudah tidak tersedia.',
      );
  }
  async function checkRole(code, transaction) {
    if (!(await repo.findRole(code, transaction))?.active)
      throw new AppError(
        422,
        'INVALID_ROLE',
        'Role yang dipilih belum tersedia.',
      );
  }
  return {
    options: async () => ({
      roles: (await repo.roles()).map((row) => ({
        ...row.toJSON(),
        menus: catalog
          .filter((m) => row.menuKeys.includes(m.key))
          .map((m) => m.label),
      })),
    }),
    list: run(async (query) => {
      const { rows, count } = await repo.list(query);
      return {
        data: rows.map(profile),
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total: count,
          totalPages: Math.ceil(count / query.pageSize),
        },
      };
    }),
    get: run(async (id) => profile(requireUser(await repo.get(id)))),
    create: run(async (data, actorId) => {
      const passwordHash = await bcrypt.hash(data.password, 12);
      return repo.transaction(async (transaction) => {
        await actorGuard(actorId, transaction);
        await checkRole(data.roleCode, transaction);
        const row = await repo.create(
          {
            id: randomUUID(),
            username: data.username,
            name: data.name,
            roleCode: data.roleCode,
            active: data.active,
            passwordHash,
            email: null,
            revision: 0,
          },
          transaction,
        );
        return profile(row);
      });
    }),
    update: run((id, data, actorId) =>
      repo.transaction(async (transaction) => {
        await actorGuard(actorId, transaction);
        const row = requireUser(await repo.get(id, transaction, true));
        checkRevision(row, data.revision);
        await checkRole(data.roleCode, transaction);
        if (id === actorId && (!data.active || data.roleCode !== row.roleCode))
          throw new AppError(
            409,
            'SELF_ACCESS_PROTECTED',
            'Anda tidak dapat menonaktifkan akun sendiri atau mengubah role akun sendiri.',
          );
        const sessionsRevoked =
          row.roleCode !== data.roleCode ||
          Boolean(row.active) !== data.active ||
          row.username.toLowerCase() !== data.username.toLowerCase();
        await repo.update(
          row,
          {
            username: data.username,
            name: data.name,
            roleCode: data.roleCode,
            active: data.active,
            revision: row.revision + 1,
          },
          transaction,
        );
        if (sessionsRevoked) await repo.revokeSessions(id, transaction);
        return { user: profile(row), sessionsRevoked };
      }),
    ),
    resetPassword: run(async (id, data, actorId) => {
      const passwordHash = await bcrypt.hash(data.password, 12);
      return repo.transaction(async (transaction) => {
        await actorGuard(actorId, transaction);
        const row = requireUser(await repo.get(id, transaction, true));
        checkRevision(row, data.revision);
        await repo.update(
          row,
          { passwordHash, revision: row.revision + 1 },
          transaction,
        );
        await repo.revokeSessions(id, transaction);
        return { user: profile(row), sessionsRevoked: true };
      });
    }),
  };
}
module.exports = { createUserService };
