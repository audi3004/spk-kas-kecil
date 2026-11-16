// Menggunakan skema MariaDB yang telah dimigrasi dan fixture akun username sementara.
// Tidak melakukan sync, truncate, maupun menghapus data pengguna.
const { test } = require('node:test');
const assert = require('node:assert/strict');
test('MariaDB: tiga role, rotasi dan pencabutan sesi', async () => {
  const env = require('../src/config/env');
  const { createAuthFixtures } = require('./helpers/authFixtures.cjs');
  const fixtures = await createAuthFixtures();
  const { db, Session } = require('../src/models');
  const repo = require('../src/repositories/authRepository');
  const { createAuthService } = require('../src/services/authService');
  const service = createAuthService(repo, env);
  const ids = [];
  try {
    await db.authenticate();
    for (const role of ['PEMOHON', 'KEUANGAN', 'ADMINISTRATOR']) {
      const r = await service.login({
        ...fixtures.credentials(role),
      });
      const auth = await service.authenticate(r.accessToken);
      ids.push(auth.sessionId);
      assert.equal(auth.user.role, role);
      const next = await service.refresh(r.refreshToken);
      await assert.rejects(service.refresh(r.refreshToken));
      await assert.rejects(service.authenticate(next.accessToken));
      const fresh = await service.login({
        ...fixtures.credentials(role),
      });
      ids.push((await service.authenticate(fresh.accessToken)).sessionId);
      await service.logout(fresh.refreshToken);
      await assert.rejects(service.authenticate(fresh.accessToken));
    }
  } finally {
    if (ids.length) await Session.destroy({ where: { id: ids } });
    await fixtures.cleanup();
    await db.close();
  }
});
