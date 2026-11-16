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
      'request_events',
      {
        id: { type: S.UUID, primaryKey: true, allowNull: false },
        request_id: ref('requests'),
        actor_id: ref('users'),
        actor_name: { type: S.STRING(120), allowNull: false },
        actor_role: { type: S.STRING(32), allowNull: false },
        action: { type: S.STRING(32), allowNull: false },
        from_status: { type: S.STRING(16), allowNull: false },
        to_status: { type: S.STRING(16), allowNull: false },
        revision: { type: S.INTEGER.UNSIGNED, allowNull: false },
        note: { type: S.TEXT, allowNull: false },
        snapshot: { type: S.JSON, allowNull: false },
        created_at: { type: S.DATE, allowNull: false },
      },
      { engine: 'InnoDB', charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
    );
    await q.addIndex('request_events', ['request_id', 'revision'], {
      unique: true,
    });
  },
  async down(q) {
    await q.dropTable('request_events');
  },
};
