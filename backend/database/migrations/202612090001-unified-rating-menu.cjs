module.exports = {
  async up(q) {
    await q.sequelize.transaction(async (transaction) => {
      const [roles] = await q.sequelize.query(
        'SELECT code,menu_keys FROM roles FOR UPDATE',
        { transaction },
      );
      for (const role of roles) {
        const before =
          typeof role.menu_keys === 'string'
            ? JSON.parse(role.menu_keys)
            : role.menu_keys;
        const after = [
          ...new Set(
            before.map((key) =>
              ['conditions', 'transactionTypes'].includes(key)
                ? 'ratings'
                : key,
            ),
          ),
        ];
        if (JSON.stringify(before) === JSON.stringify(after)) continue;
        await q.sequelize.query(
          'UPDATE roles SET menu_keys=:menus, revision=revision+1, updated_at=UTC_TIMESTAMP() WHERE code=:code',
          {
            replacements: { menus: JSON.stringify(after), code: role.code },
            transaction,
          },
        );
        await q.sequelize.query(
          'UPDATE users SET revision=revision+1 WHERE role_code=:code',
          { replacements: { code: role.code }, transaction },
        );
        await q.sequelize.query(
          'UPDATE refresh_sessions SET revoked_at=UTC_TIMESTAMP() WHERE revoked_at IS NULL AND user_id IN (SELECT id FROM users WHERE role_code=:code)',
          { replacements: { code: role.code }, transaction },
        );
      }
    });
  },
  async down() {
    throw new Error(
      'Penyatuan hak akses tidak dapat dibalik otomatis. Pulihkan konfigurasi role dari cadangan bila diperlukan.',
    );
  },
};
