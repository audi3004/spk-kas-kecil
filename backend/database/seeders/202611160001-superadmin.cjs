'use strict';
const { randomUUID } = require('node:crypto');
const bcrypt = require('bcrypt');
const { z } = require('zod');
const usernameSchema = require('../../src/validators/username');
module.exports = {
  async up(q) {
    if (process.env.NODE_ENV === 'production')
      throw new Error('Bootstrap akun lokal tidak dijalankan pada production.');
    const username = usernameSchema.parse(process.env.ADMIN_USERNAME);
    const password = z
      .string()
      .min(12)
      .refine((v) => Buffer.byteLength(v, 'utf8') <= 72)
      .parse(process.env.ADMIN_PASSWORD);
    const passwordHash = await bcrypt.hash(password, 12);
    await q.sequelize.transaction(async (transaction) => {
      for (const code of ['PEMOHON', 'KEUANGAN', 'ADMINISTRATOR']) {
        const [roles] = await q.sequelize.query(
          'SELECT code FROM roles WHERE code=:code',
          { replacements: { code }, transaction },
        );
        if (!roles.length)
          await q.bulkInsert(
            'roles',
            [
              {
                code,
                name: code,
                approval_stage:
                  require('../../src/config/permissions').defaults(code)
                    .approvalStage,
                menu_keys: JSON.stringify(
                  require('../../src/config/permissions').defaults(code)
                    .menuKeys,
                ),
                request_scope: require('../../src/config/permissions').defaults(
                  code,
                ).requestScope,
                can_create_requests:
                  require('../../src/config/permissions').defaults(code)
                    .canCreateRequests,
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
            { transaction },
          );
      }
      const [existing] = await q.sequelize.query(
        'SELECT id,role_code FROM users WHERE username=:username FOR UPDATE',
        { replacements: { username }, transaction },
      );
      if (existing.length && existing[0].role_code !== 'ADMINISTRATOR')
        throw new Error(
          'Username sudah dipakai oleh akun non-Administrator. Akun tidak diubah.',
        );
      if (!existing.length) {
        const now = new Date();
        await q.bulkInsert(
          'users',
          [
            {
              id: randomUUID(),
              username,
              name: 'Superadmin',
              email: null,
              password_hash: passwordHash,
              role_code: 'ADMINISTRATOR',
              active: true,
              created_at: now,
              updated_at: now,
            },
          ],
          { transaction },
        );
      }
      // Hanya tiga akun dari seeder demo lama; akun lain tidak disentuh.
      for (const role of ['PEMOHON', 'KEUANGAN', 'ADMINISTRATOR']) {
        const [demo] = await q.sequelize.query(
          'SELECT id FROM users WHERE name=:name AND email=:email AND role_code=:role FOR UPDATE',
          {
            replacements: {
              name: 'Demo ' + role,
              email: role.toLowerCase() + '@example.test',
              role,
            },
            transaction,
          },
        );
        for (const account of demo) {
          const now = new Date();
          await q.bulkUpdate(
            'users',
            { active: false, updated_at: now },
            { id: account.id },
            { transaction },
          );
          await q.bulkUpdate(
            'refresh_sessions',
            { revoked_at: now, updated_at: now },
            { user_id: account.id },
            { transaction },
          );
        }
      }
    });
  },
  async down() {
    throw new Error('Akun Administrator tidak dihapus otomatis.');
  },
};
