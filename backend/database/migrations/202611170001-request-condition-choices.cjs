module.exports = {
  async up(q, S) {
    await q.addColumn('rating_rules', 'active', {
      type: S.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    });
    for (const name of ['impact_rule_id', 'substitute_rule_id'])
      await q.addColumn('requests', name, { type: S.UUID, allowNull: true });
    for (const name of ['impact_selection', 'substitute_selection'])
      await q.addColumn('requests', name, { type: S.JSON, allowNull: true });
  },
  async down(q) {
    for (const name of [
      'substitute_selection',
      'impact_selection',
      'substitute_rule_id',
      'impact_rule_id',
    ])
      await q.removeColumn('requests', name);
    await q.removeColumn('rating_rules', 'active');
  },
};
