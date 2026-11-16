'use strict';
const { randomUUID } = require('node:crypto');
const {
  importanceLevels,
  transactionTypes,
} = require('../data/transaction-types.cjs');
module.exports = {
  async up(q) {
    if (process.env.NODE_ENV === 'production')
      throw new Error(
        'Seeder jenis transaksi hanya untuk development atau test.',
      );
    await q.sequelize.transaction(async (transaction) => {
      const [rows] = await q.sequelize.query('SELECT id, name FROM divisions', {
        transaction,
      });
      const divisions = new Map();
      for (const name of new Set(transactionTypes.map((item) => item[1]))) {
        const matches = rows.filter((row) => row.name === name);
        if (matches.length !== 1)
          throw new Error(
            'Bagian ' +
              name +
              ' harus tersedia tepat satu kali. Periksa master bagian atau jalankan npm run seed:divisions.',
          );
        divisions.set(name, matches[0].id);
      }
      for (const [score, name, description] of importanceLevels) {
        const [existing] = await q.sequelize.query(
          'SELECT score FROM importance_levels WHERE score = :score',
          { replacements: { score }, transaction },
        );
        if (!existing.length)
          await q.bulkInsert(
            'importance_levels',
            [{ score, name, description }],
            { transaction },
          );
      }
      for (const [
        code,
        divisionName,
        name,
        example,
        importance_score,
      ] of transactionTypes) {
        const division_id = divisions.get(divisionName);
        const [existing] = await q.sequelize.query(
          'SELECT id FROM transaction_types WHERE code = :code OR (division_id = :division_id AND name = :name) LIMIT 1',
          { replacements: { code, division_id, name }, transaction },
        );
        if (existing.length) continue;
        const now = new Date();
        await q.bulkInsert(
          'transaction_types',
          [
            {
              id: randomUUID(),
              code,
              division_id,
              name,
              example,
              importance_score,
              created_at: now,
              updated_at: now,
            },
          ],
          { transaction },
        );
      }
    });
  },
  async down() {
    throw new Error(
      'Data jenis transaksi dan skala tidak dihapus otomatis. Tinjau data master terlebih dahulu.',
    );
  },
};
