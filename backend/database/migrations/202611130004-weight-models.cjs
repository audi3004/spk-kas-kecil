'use strict';
module.exports = {
  async up(q, S) {
    const opts = {
      engine: 'InnoDB',
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci',
    };
    await q.createTable(
      'weight_models',
      {
        id: { type: S.UUID, primaryKey: true, allowNull: false },
        version: { type: S.INTEGER.UNSIGNED, allowNull: false, unique: true },
        name: { type: S.STRING(120), allowNull: false },
        status: { type: S.STRING(16), allowNull: false, defaultValue: 'DRAFT' },
        revision: {
          type: S.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
        },
        method_version: { type: S.STRING(80), allowNull: false },
        criteria: { type: S.JSON, allowNull: false },
        answers: { type: S.JSON, allowNull: false },
        result: { type: S.JSON, allowNull: true },
        parent_id: { type: S.UUID, allowNull: true },
        published_at: { type: S.DATE, allowNull: true },
        activated_at: { type: S.DATE, allowNull: true },
        deactivated_at: { type: S.DATE, allowNull: true },
        created_by: {
          type: S.UUID,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onDelete: 'SET NULL',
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
      'weight_model_state',
      {
        id: { type: S.INTEGER, primaryKey: true, allowNull: false },
        next_version: { type: S.INTEGER.UNSIGNED, allowNull: false },
        active_model_id: {
          type: S.UUID,
          allowNull: true,
          references: { model: 'weight_models', key: 'id' },
          onDelete: 'RESTRICT',
        },
      },
      opts,
    );
    await q.bulkInsert('weight_model_state', [
      { id: 1, next_version: 1, active_model_id: null },
    ]);
  },
  async down(q) {
    await q.dropTable('weight_model_state');
    await q.dropTable('weight_models');
  },
};
