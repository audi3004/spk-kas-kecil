'use strict';
module.exports = {
  async up(q, S) {
    const options = {
      engine: 'InnoDB',
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci',
    };
    await q.createTable(
      'importance_levels',
      {
        score: { type: S.TINYINT.UNSIGNED, primaryKey: true, allowNull: false },
        name: { type: S.STRING(80), allowNull: false },
        description: { type: S.STRING(500), allowNull: false },
      },
      options,
    );
    await q.createTable(
      'transaction_types',
      {
        id: { type: S.UUID, primaryKey: true, allowNull: false },
        code: { type: S.STRING(32), allowNull: false, unique: true },
        division_id: {
          type: S.UUID,
          allowNull: false,
          references: { model: 'divisions', key: 'id' },
          onDelete: 'RESTRICT',
          onUpdate: 'CASCADE',
        },
        name: { type: S.STRING(190), allowNull: false },
        example: { type: S.STRING(500), allowNull: true },
        importance_score: {
          type: S.TINYINT.UNSIGNED,
          allowNull: false,
          references: { model: 'importance_levels', key: 'score' },
          onDelete: 'RESTRICT',
          onUpdate: 'RESTRICT',
        },
        created_at: { type: S.DATE, allowNull: false },
        updated_at: { type: S.DATE, allowNull: false },
      },
      options,
    );
  },
  async down(q) {
    await q.dropTable('transaction_types');
    await q.dropTable('importance_levels');
  },
};
