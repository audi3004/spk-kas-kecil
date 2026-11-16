const { randomUUID } = require('node:crypto');
const { AppError } = require('../utils/errors');
function createDivisionService(repo) {
  const missing = () =>
    new AppError(404, 'DIVISION_NOT_FOUND', 'Divisi/bagian tidak ditemukan.');
  async function write(operation) {
    try {
      return await operation();
    } catch (e) {
      if (e.name === 'SequelizeUniqueConstraintError')
        throw new AppError(
          409,
          'DIVISION_CODE_EXISTS',
          'Kode divisi/bagian sudah digunakan.',
        );
      if (e.name === 'SequelizeForeignKeyConstraintError')
        throw new AppError(
          409,
          'DIVISION_IN_USE',
          'Divisi/bagian masih digunakan dan tidak dapat dihapus.',
        );
      throw e;
    }
  }
  return {
    async list(query) {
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
    async get(id) {
      const item = await repo.find(id);
      if (!item) throw missing();
      return item;
    },
    create: (data) => write(() => repo.create({ id: randomUUID(), ...data })),
    async update(id, data) {
      return write(async () => {
        const item = await repo.update(id, data);
        if (!item) throw missing();
        return item;
      });
    },
    async remove(id) {
      return write(async () => {
        if (!(await repo.remove(id))) throw missing();
      });
    },
  };
}
module.exports = { createDivisionService };
