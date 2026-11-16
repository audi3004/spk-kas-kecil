'use strict';
module.exports = {
  async up(q, S) {
    await q.addColumn('users', 'username', {
      type: S.STRING(50),
      allowNull: true,
    });
    const [rows] = await q.sequelize.query('SELECT id FROM users');
    for (const { id } of rows)
      await q.bulkUpdate(
        'users',
        { username: 'user_' + String(id).replace(/-/g, '') },
        { id },
      );
    await q.changeColumn('users', 'username', {
      type: S.STRING(50),
      allowNull: false,
    });
    await q.addIndex('users', ['username'], {
      name: 'users_username_unique',
      unique: true,
    });
    await q.changeColumn('users', 'email', {
      type: S.STRING(190),
      allowNull: true,
    });
  },
  async down(q, S) {
    const [rows] = await q.sequelize.query(
      'SELECT COUNT(*) AS total FROM users WHERE email IS NULL',
    );
    if (Number(rows[0].total))
      throw new Error(
        'Rollback memerlukan email untuk seluruh pengguna terlebih dahulu. Data akun tidak dihapus otomatis.',
      );
    await q.changeColumn('users', 'email', {
      type: S.STRING(190),
      allowNull: false,
    });
    await q.removeIndex('users', 'users_username_unique');
    await q.removeColumn('users', 'username');
  },
};
