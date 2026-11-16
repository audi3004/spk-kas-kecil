'use strict';
module.exports = {
  async up(q, S) {
    await q.createTable(
      'divisions',
      {
        id: { type: S.UUID, primaryKey: true, allowNull: false },
        code: { type: S.STRING(32), allowNull: false, unique: true },
        name: { type: S.STRING(120), allowNull: false },
        description: { type: S.STRING(500), allowNull: true },
        created_at: { type: S.DATE, allowNull: false },
        updated_at: { type: S.DATE, allowNull: false },
      },
      { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
    );
  },
  async down(q) {
    await q.dropTable('divisions');
  },
};
