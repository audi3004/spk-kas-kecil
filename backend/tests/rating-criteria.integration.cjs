const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
test('MariaDB HTTP: pengaturan rating, validasi, konflik revisi dan otorisasi', async () => {
  const env = require('../src/config/env');
  const { createAuthFixtures } = require('./helpers/authFixtures.cjs');
  const fixtures = await createAuthFixtures();
  const { db, Session } = require('../src/models');
  const { createAuthService } = require('../src/services/authService');
  const { createApp } = require('../src/app');
  const {
    createRatingCriterionService,
  } = require('../src/services/ratingCriterionService');
  const repo = require('../src/repositories/ratingCriterionRepository');
  const auth = createAuthService(
    require('../src/repositories/authRepository'),
    env,
  );
  const originalTransaction = db.transaction;
  const outer = await db.transaction();
  // Isolasi seluruh PUT konfigurasi dalam transaksi yang selalu di-rollback.
  // Kode repository dan SQL nyata tetap dijalankan; data konfigurasi pengguna tidak berubah.
  const isolatedRepo = {
    ...repo,
    replace: async (...args) => {
      db.transaction = async (callback) => callback(outer);
      try {
        return await repo.replace(...args);
      } finally {
        db.transaction = originalTransaction;
      }
    },
  };
  const app = createApp({
    env: { ...env, NODE_ENV: 'test' },
    service: auth,
    ratingCriterionService: createRatingCriterionService(isolatedRepo),
  });
  const client = request(app),
    sessions = [];
  try {
    assert.equal((await client.get('/api/v1/rating-criteria')).status, 401);
    let token;
    for (const role of ['ADMINISTRATOR', 'PEMOHON', 'KEUANGAN']) {
      const login = await client
        .post('/api/v1/auth/login')
        .set('Origin', env.origins[0])
        .send({
          ...fixtures.credentials(role),
        });
      assert.equal(login.status, 200);
      const access = login.body.data.accessToken;
      sessions.push((await auth.authenticate(access)).sessionId);
      if (role === 'ADMINISTRATOR') {
        token = access;
        continue;
      }
      for (const [method, url] of [
        ['get', ''],
        ['get', '/C4'],
        ['put', '/C4'],
      ]) {
        const operation = client[method]('/api/v1/rating-criteria' + url);
        assert.equal(
          (await operation.auth(access, { type: 'bearer' })).status,
          403,
        );
      }
    }
    const call = (method, code = '') => {
      const operation = client[method](
        '/api/v1/rating-criteria' + (code ? '/' + code : ''),
      );
      return operation.auth(token, { type: 'bearer' });
    };
    const initial = await call('get');
    assert.equal(initial.status, 200);
    assert.deepEqual(
      initial.body.data.map((row) => row.code),
      ['C2', 'C3', 'C4', 'C5'],
    );
    const revisions = Object.fromEntries(
      initial.body.data.map((row) => [row.code, row.revision]),
    );
    const range = (label, lowerBound, upperBound, score) => ({
      label,
      lowerBound,
      upperBound,
      score,
    });
    const money = {
      revision: revisions.C4,
      rules: [
        range('Uji pertama', '0', '9999999999999999.98', 1),
        range('Uji kedua', '9999999999999999.98', null, 5),
      ],
    };
    const saved = await call('put', 'C4').send(money);
    assert.equal(saved.status, 200);
    assert.equal(saved.body.data.rules[0].upperBound, '9999999999999999.98');
    assert.equal(
      saved.body.data.updatedBy,
      (await auth.authenticate(token)).user.id,
    );
    assert.equal((await call('put', 'C4').send(money)).status, 409);
    assert.equal(
      (
        await call('put', 'C4').send({
          ...money,
          revision: saved.body.data.revision,
          rules: [
            range('Celah', '0', '10', 1),
            range('Berikut', '11', null, 5),
          ],
        })
      ).status,
      422,
    );
    assert.equal(
      (
        await call('put', 'C4').send({
          revision: saved.body.data.revision,
          rules: [{ ...range('ID asing', '0', null, 3), id: randomUUID() }],
        })
      ).status,
      422,
    );
    const roundtrip = await call('put', 'C4').send({
      revision: saved.body.data.revision,
      rules: saved.body.data.rules.map(
        ({ id, label, description, score, lowerBound, upperBound }) => ({
          id,
          label,
          description: description || '',
          score,
          lowerBound,
          upperBound,
        }),
      ),
    });
    assert.equal(roundtrip.status, 200);
    assert.equal(roundtrip.body.data.rules[0].id, saved.body.data.rules[0].id);
    const time = {
      revision: revisions.C2,
      timeBasis: 'NEED_DATE',
      rules: [range('0-7', '0', '8', 5), range('8 ke atas', '8', null, 1)],
    };
    assert.equal(
      (await call('put', 'C2').send({ ...time, timeBasis: null })).status,
      422,
    );
    const timeSaved = await call('put', 'C2').send(time);
    assert.equal(timeSaved.status, 200);
    assert.equal(timeSaved.body.data.rules[0].upperBound, '8');
    for (const code of ['C3', 'C5']) {
      const changed = await call('put', code).send({
        revision: revisions[code],
        rules: [
          range('Kondisi uji A', null, null, 1),
          { ...range('Kondisi uji B', null, null, 5), active: false },
        ],
      });
      assert.equal(changed.status, 200);
      assert.equal(changed.body.data.rules[0].lowerBound, null);
      assert.equal(changed.body.data.rules[0].active, true);
      assert.equal(changed.body.data.rules[1].active, false);
    }
    assert.equal((await call('get', 'C1')).status, 422);
    assert.equal(
      (
        await call('put', 'C3').send({
          revision: revisions.C3,
          rules: [],
          role: 'ADMINISTRATOR',
        })
      ).status,
      422,
    );
  } finally {
    db.transaction = originalTransaction;
    await outer.rollback();
    if (sessions.length) await Session.destroy({ where: { id: sessions } });
    await fixtures.cleanup();
    await db.close();
  }
});
