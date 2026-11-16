'use strict';
module.exports = {
  async up(q, S) {
    const opts = {
      engine: 'InnoDB',
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci',
    };
    await q.createTable(
      'rating_criteria',
      {
        code: { type: S.STRING(2), primaryKey: true, allowNull: false },
        name: { type: S.STRING(120), allowNull: false },
        kind: { type: S.STRING(16), allowNull: false },
        time_basis: { type: S.STRING(24), allowNull: true },
        revision: {
          type: S.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
        },
        updated_by: {
          type: S.UUID,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onDelete: 'SET NULL',
        },
        created_at: { type: S.DATE, allowNull: false },
        updated_at: { type: S.DATE, allowNull: false },
      },
      opts,
    );
    await q.createTable(
      'rating_rules',
      {
        id: { type: S.UUID, primaryKey: true, allowNull: false },
        criterion_code: {
          type: S.STRING(2),
          allowNull: false,
          references: { model: 'rating_criteria', key: 'code' },
          onDelete: 'CASCADE',
        },
        label: { type: S.STRING(120), allowNull: false },
        description: { type: S.STRING(500), allowNull: true },
        score: { type: S.TINYINT.UNSIGNED, allowNull: false },
        lower_bound: { type: S.DECIMAL(18, 2), allowNull: true },
        upper_bound: { type: S.DECIMAL(18, 2), allowNull: true },
        position: { type: S.INTEGER.UNSIGNED, allowNull: false },
        created_at: { type: S.DATE, allowNull: false },
        updated_at: { type: S.DATE, allowNull: false },
      },
      opts,
    );
    const now = new Date();
    await q.bulkInsert(
      'rating_criteria',
      [
        ['C2', 'Waktu / Urgensi', 'DAYS'],
        ['C3', 'Dampak Penundaan', 'CATEGORY'],
        ['C4', 'Nominal Pengajuan', 'MONEY'],
        ['C5', 'Ketiadaan Pengganti', 'CATEGORY'],
      ].map(([code, name, kind]) => ({
        code,
        name,
        kind,
        time_basis: null,
        revision: 0,
        updated_by: null,
        created_at: now,
        updated_at: now,
      })),
    );
  },
  async down(q) {
    await q.dropTable('rating_rules');
    await q.dropTable('rating_criteria');
  },
};
