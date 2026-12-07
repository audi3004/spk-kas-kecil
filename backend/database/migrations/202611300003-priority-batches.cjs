module.exports = {
  async up(q, S) {
    await q.createTable(
      'priority_batches',
      {
        id: { type: S.UUID, primaryKey: true, allowNull: false },
        name: { type: S.STRING(120), allowNull: false },
        reference_date: { type: S.DATEONLY, allowNull: false },
        overdue_policy: { type: S.STRING(16), allowNull: false },
        model_id: {
          type: S.UUID,
          allowNull: false,
          references: { model: 'weight_models', key: 'id' },
          onDelete: 'RESTRICT',
          onUpdate: 'CASCADE',
        },
        model_version: { type: S.INTEGER.UNSIGNED, allowNull: false },
        candidate_count: { type: S.INTEGER.UNSIGNED, allowNull: false },
        ranked_count: { type: S.INTEGER.UNSIGNED, allowNull: false },
        excluded_count: { type: S.INTEGER.UNSIGNED, allowNull: false },
        total_amount: { type: S.STRING(40), allowNull: false },
        created_by: {
          type: S.UUID,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'RESTRICT',
          onUpdate: 'CASCADE',
        },
        created_by_name: { type: S.STRING(120), allowNull: false },
        snapshot: { type: S.JSON, allowNull: false },
        created_at: { type: S.DATE, allowNull: false },
      },
      { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
    );
    await q.addIndex('priority_batches', ['created_at']);
    await q.addIndex('priority_batches', ['reference_date']);
  },
  async down(q) {
    await q.dropTable('priority_batches');
  },
};
