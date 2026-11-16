'use strict';
// Seed simulasi lokal yang telah disetujui pemilik proyek.
const { randomUUID } = require('node:crypto');
const configurations = require('../data/rating-criteria.cjs');
const { body } = require('../../src/validators/ratingCriterion');
const { normalizeDecimal } = require('../../src/domain/ratingConfig');
module.exports = {
  async up(q) {
    if (process.env.NODE_ENV === 'production')
      throw new Error(
        'Seed rating simulasi hanya untuk development atau test.',
      );
    const validated = configurations.map(({ code, ...config }) => ({
      code,
      ...body(code).parse({ revision: 0, ...config }),
    }));
    await q.sequelize.transaction(async (transaction) => {
      for (const config of validated) {
        const [rows] = await q.sequelize.query(
          'SELECT code, revision, time_basis, updated_by FROM rating_criteria WHERE code = :code FOR UPDATE',
          { replacements: { code: config.code }, transaction },
        );
        const criterion = rows[0];
        if (!criterion)
          throw new Error(
            'Kriteria ' +
              config.code +
              ' belum ada. Jalankan migration terlebih dahulu.',
          );
        const [existing] = await q.sequelize.query(
          'SELECT id FROM rating_rules WHERE criterion_code = :code LIMIT 1',
          { replacements: { code: config.code }, transaction },
        );
        // Bahkan pengaturan yang pernah dikosongkan pengguna tidak diisi ulang.
        if (
          existing.length ||
          criterion.revision !== 0 ||
          criterion.time_basis !== null ||
          criterion.updated_by !== null
        )
          continue;
        const now = new Date();
        await q.bulkInsert(
          'rating_rules',
          config.rules.map((rule, position) => ({
            id: randomUUID(),
            criterion_code: config.code,
            label: rule.label,
            description: rule.description,
            score: rule.score,
            lower_bound: normalizeDecimal(rule.lowerBound),
            upper_bound: normalizeDecimal(rule.upperBound),
            position,
            created_at: now,
            updated_at: now,
          })),
          { transaction },
        );
        await q.bulkUpdate(
          'rating_criteria',
          { revision: 1, time_basis: config.timeBasis, updated_at: now },
          { code: config.code },
          { transaction },
        );
      }
    });
  },
  async down() {
    throw new Error(
      'Aturan yang sudah diisi tidak dihapus otomatis. Tinjau melalui Aturan Rating Kriteria.',
    );
  },
};
