const { randomUUID } = require('node:crypto');
const { AppError } = require('../utils/errors');
function createTransactionTypeService(repo) {
  const missing = () =>
    new AppError(
      404,
      'TRANSACTION_TYPE_NOT_FOUND',
      'Jenis transaksi tidak ditemukan.',
    );
  async function write(fn, removing = false) {
    try {
      return await fn();
    } catch (e) {
      if (e.name === 'SequelizeUniqueConstraintError')
        throw new AppError(
          409,
          'TRANSACTION_TYPE_CODE_EXISTS',
          'Kode jenis transaksi sudah digunakan.',
        );
      if (e.name === 'SequelizeForeignKeyConstraintError')
        throw new AppError(
          removing ? 409 : 422,
          removing ? 'TRANSACTION_TYPE_IN_USE' : 'INVALID_REFERENCE',
          removing
            ? 'Jenis transaksi masih digunakan dan tidak dapat dihapus.'
            : 'Bagian atau tingkat kepentingan tidak tersedia. Muat ulang pilihan.',
        );
      throw e;
    }
  }
  async function references(data) {
    const [division, level] = await Promise.all([
      repo.findDivision(data.divisionId),
      repo.findImportance(data.importanceScore),
    ]);
    if (!division)
      throw new AppError(
        422,
        'INVALID_DIVISION',
        'Bagian yang dipilih tidak tersedia.',
      );
    if (!level)
      throw new AppError(
        422,
        'INVALID_IMPORTANCE_LEVEL',
        'Tingkat kepentingan yang dipilih tidak tersedia.',
      );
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
      const row = await repo.find(id);
      if (!row) throw missing();
      return row;
    },
    async options() {
      const [divisions, importanceLevels] = await Promise.all([
        repo.divisions(),
        repo.levels(),
      ]);
      return { divisions, importanceLevels };
    },
    levels: () => repo.levels(),
    async create(data) {
      return write(async () => {
        await references(data);
        return repo.create({ id: randomUUID(), ...data });
      });
    },
    async update(id, data) {
      return write(async () => {
        if (!(await repo.find(id))) throw missing();
        await references(data);
        const row = await repo.update(id, data);
        if (!row) throw missing();
        return row;
      });
    },
    async remove(id) {
      return write(async () => {
        if (!(await repo.remove(id))) throw missing();
      }, true);
    },
  };
}
module.exports = { createTransactionTypeService };
