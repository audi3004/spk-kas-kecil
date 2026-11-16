'use strict';
module.exports = {
  async up(q, S) {
    // DDL MariaDB melakukan implicit commit; jangan mengklaim rollback atomik.
    const opts = {
      engine: 'InnoDB',
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci',
    };
    const audit = {
      created_at: { type: S.DATE, allowNull: false },
      updated_at: { type: S.DATE, allowNull: false },
    };
    await q.createTable(
      'roles',
      {
        code: { type: S.STRING(32), primaryKey: true },
        name: { type: S.STRING(80), allowNull: false },
        ...audit,
      },
      opts,
    );
    await q.createTable(
      'users',
      {
        id: { type: S.UUID, primaryKey: true },
        name: { type: S.STRING(120), allowNull: false },
        email: { type: S.STRING(190), allowNull: false, unique: true },
        password_hash: { type: S.STRING(100), allowNull: false },
        role_code: {
          type: S.STRING(32),
          allowNull: false,
          references: { model: 'roles', key: 'code' },
        },
        active: { type: S.BOOLEAN, allowNull: false, defaultValue: true },
        ...audit,
      },
      opts,
    );
    await q.createTable(
      'refresh_sessions',
      {
        id: { type: S.UUID, primaryKey: true },
        user_id: {
          type: S.UUID,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
        },
        token_hash: { type: S.STRING(64), allowNull: false },
        expires_at: { type: S.DATE, allowNull: false },
        revoked_at: { type: S.DATE },
        ...audit,
      },
      opts,
    );
    await q.addIndex('refresh_sessions', ['user_id']);
    await q.addIndex('refresh_sessions', ['expires_at']);
  },
  async down(q) {
    await q.dropTable('refresh_sessions');
    await q.dropTable('users');
    await q.dropTable('roles');
  },
};
