module.exports = {
  async up(q, S) {
    await q.addColumn('roles', 'approval_stage', {
      type: S.STRING(8),
      allowNull: false,
      defaultValue: 'NONE',
    });
    await q.bulkUpdate(
      'roles',
      { approval_stage: 'CHECKER' },
      { code: 'KEUANGAN' },
    );
    await q.bulkUpdate(
      'roles',
      { approval_stage: 'APPROVER' },
      { code: 'ADMINISTRATOR' },
    );
    await q.sequelize.transaction(async (transaction) => {
      const [rows] = await q.sequelize.query(
        'SELECT code,menu_keys FROM roles',
        { transaction },
      );
      const codes = rows
        .filter((row) =>
          (typeof row.menu_keys === 'string'
            ? JSON.parse(row.menu_keys)
            : row.menu_keys
          ).includes('approvals'),
        )
        .map((row) => row.code);
      if (codes.length) {
        await q.sequelize.query(
          'UPDATE users SET revision=revision+1 WHERE role_code IN (:codes)',
          { replacements: { codes }, transaction },
        );
        await q.sequelize.query(
          'UPDATE refresh_sessions SET revoked_at=UTC_TIMESTAMP() WHERE revoked_at IS NULL AND user_id IN (SELECT id FROM users WHERE role_code IN (:codes))',
          { replacements: { codes }, transaction },
        );
      }
    });
  },
  async down(q) {
    await q.removeColumn('roles', 'approval_stage');
  },
};
