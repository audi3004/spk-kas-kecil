const { AppError } = require('../utils/errors');
const { catalog, hasMenu } = require('../config/permissions');
function createRoleService(repo) {
  const fail = (s, c, m) => {
    throw new AppError(s, c, m);
  };
  const run = async (fn) => {
    try {
      return await fn();
    } catch (e) {
      if (e.name === 'SequelizeUniqueConstraintError')
        fail(409, 'ROLE_EXISTS', 'Kode hak akses sudah digunakan.');
      if (e.name === 'SequelizeForeignKeyConstraintError')
        fail(409, 'ROLE_IN_USE', 'Hak akses masih dipakai pengguna.');
      throw e;
    }
  };
  async function guard(actorId, t) {
    await repo.get('ADMINISTRATOR', t, true);
    const actor = await repo.actor(actorId, t);
    const role = actor && (await repo.get(actor.roleCode, t));
    if (
      !actor?.active ||
      !role?.active ||
      !hasMenu({ roleCode: actor.roleCode, Role: role }, 'roles')
    )
      fail(403, 'FORBIDDEN', 'Hak pengelolaan sudah tidak tersedia.');
    return actor;
  }
  const system = ['ADMINISTRATOR', 'PEMOHON', 'KEUANGAN'];
  return {
    catalog: () => catalog,
    list: () => repo.list(),
    create: (data, id) =>
      run(() =>
        repo.transaction(async (t) => {
          await guard(id, t);
          return repo.create({ ...data, revision: 0 }, t);
        }),
      ),
    update: (code, data, id) =>
      run(() =>
        repo.transaction(async (t) => {
          const actor = await guard(id, t);
          const row = await repo.get(code, t, true);
          if (!row) fail(404, 'ROLE_NOT_FOUND', 'Hak akses tidak ditemukan.');
          if (code === 'ADMINISTRATOR')
            fail(
              409,
              'ROLE_PROTECTED',
              'Hak akses Administrator bawaan dilindungi.',
            );
          if (code === actor.roleCode)
            fail(
              409,
              'SELF_ROLE_PROTECTED',
              'Gunakan administrator lain untuk mengubah hak akses yang sedang Anda pakai.',
            );
          if (row.revision !== data.revision)
            fail(
              409,
              'ROLE_CHANGED',
              'Hak akses sudah berubah. Muat ulang data.',
            );
          await repo.update(row, { ...data, revision: row.revision + 1 }, t);
          await repo.invalidate(code, t);
          return row;
        }),
      ),
    remove: (code, data, id) =>
      run(() =>
        repo.transaction(async (t) => {
          await guard(id, t);
          const row = await repo.get(code, t, true);
          if (!row) fail(404, 'ROLE_NOT_FOUND', 'Hak akses tidak ditemukan.');
          if (system.includes(code))
            fail(
              409,
              'ROLE_PROTECTED',
              'Hak akses bawaan tidak dapat dihapus.',
            );
          if (row.revision !== data.revision)
            fail(409, 'ROLE_CHANGED', 'Muat ulang hak akses.');
          if (await repo.countUsers(code, t))
            fail(409, 'ROLE_IN_USE', 'Hak akses masih dipakai pengguna.');
          await repo.remove(row, t);
        }),
      ),
  };
}
module.exports = { createRoleService };
