module.exports = {
  async up(q, S) {
    const ref = (model) => ({
      type: S.UUID,
      allowNull: false,
      references: { model, key: 'id' },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    });
    await q.createTable(
      'requests',
      {
        id: { type: S.UUID, primaryKey: true, allowNull: false },
        user_id: ref('users'),
        division_id: ref('divisions'),
        transaction_type_id: ref('transaction_types'),
        name: { type: S.STRING(190), allowNull: false },
        activity: { type: S.STRING(500), allowNull: false },
        amount: { type: S.DECIMAL(18, 2), allowNull: false },
        needed_date: { type: S.DATEONLY, allowNull: false },
        impact: { type: S.TEXT, allowNull: false },
        substitute: { type: S.TEXT, allowNull: false },
        status: { type: S.STRING(16), allowNull: false, defaultValue: 'DRAFT' },
        revision: {
          type: S.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
        },
        submitted_at: { type: S.DATE, allowNull: true },
        created_at: { type: S.DATE, allowNull: false },
        updated_at: { type: S.DATE, allowNull: false },
      },
      { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
    );
    await q.addIndex('requests', ['user_id', 'created_at']);
    await q.addIndex('requests', ['status', 'created_at']);
  },
  async down(q) {
    await q.dropTable('requests');
  },
};
