const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
test('MariaDB HTTP: kuesioner, hitung, immutable, versi, aktivasi dan otorisasi model', async () => {
  const env = require('../src/config/env');
  const { createAuthFixtures } = require('./helpers/authFixtures.cjs');
  const fixtures = await createAuthFixtures();
  const { db, Session } = require('../src/models');
  const { createAuthService } = require('../src/services/authService');
  const {
    createWeightModelService,
  } = require('../src/services/weightModelService');
  const { createApp } = require('../src/app');
  const { questions } = require('../src/domain/fuzzyAhp');
  const repo = require('../src/repositories/weightModelRepository');
  const auth = createAuthService(
    require('../src/repositories/authRepository'),
    env,
  );
  const outer = await db.transaction();
  const sessions = [];
  // Seluruh model dan state tes berada dalam transaksi rollback, tanpa mengganti model aktif pengguna.
  const isolated = {
    ...repo,
    transaction: (callback) => callback(outer),
    get: (id, transaction, lock = false) =>
      repo.get(id, transaction || outer, lock),
    active: () => repo.active(outer),
    list: (query) => repo.list(query, outer),
  };
  const app = createApp({
    env: { ...env, NODE_ENV: 'test' },
    service: auth,
    weightModelService: createWeightModelService(isolated),
  });
  const client = request(app);
  let token;
  try {
    assert.equal((await client.get('/api/v1/weight-models')).status, 401);
    for (const role of ['ADMINISTRATOR', 'PEMOHON', 'KEUANGAN']) {
      const r = await client
        .post('/api/v1/auth/login')
        .set('Origin', env.origins[0])
        .send({
          ...fixtures.credentials(role),
        });
      assert.equal(r.status, 200);
      const access = r.body.data.accessToken;
      sessions.push((await auth.authenticate(access)).sessionId);
      if (role === 'ADMINISTRATOR') {
        token = access;
        continue;
      }
      for (const [method, path] of [
        ['get', ''],
        ['get', '/active'],
        ['get', '/options'],
        ['post', ''],
        ['get', '/' + randomUUID()],
        ['put', '/' + randomUUID()],
        ['delete', '/' + randomUUID()],
        ['post', '/' + randomUUID() + '/calculate'],
        ['post', '/' + randomUUID() + '/activate'],
        ['post', '/' + randomUUID() + '/deactivate'],
        ['post', '/' + randomUUID() + '/clone'],
      ]) {
        const operation = client[method]('/api/v1/weight-models' + path);
        assert.equal(
          (await operation.auth(access, { type: 'bearer' })).status,
          403,
        );
      }
    }
    const call = (method, path = '') => {
      const operation = client[method]('/api/v1/weight-models' + path);
      return operation.auth(token, { type: 'bearer' });
    };
    assert.equal((await call('get', '/options')).body.data.criteria.length, 5);
    assert.equal(
      (await call('post').send({ name: 'Test', criteriaCodes: ['C1'] })).status,
      422,
    );
    assert.equal(
      (await call('post').send({ name: 'Test', status: 'ACTIVE' })).status,
      422,
    );
    const create = await call('post').send({
      name: 'TEST-WEIGHTS-' + randomUUID().slice(0, 8),
    });
    assert.equal(create.status, 201);
    let a = create.body.data;
    assert.equal(a.status, 'DRAFT');
    assert.equal(a.questions.length, 10);
    assert.equal(a.answers.length, 0);
    assert.equal(a.result, null);
    assert.equal(
      (
        await call('post', '/' + a.id + '/calculate').send({
          revision: a.revision,
        })
      ).status,
      422,
    );
    assert.equal(
      (
        await call('post', '/' + a.id + '/activate').send({
          revision: a.revision,
        })
      ).status,
      422,
    );
    let r = await call('put', '/' + a.id).send({
      name: a.name,
      criteriaCodes: a.criteriaCodes,
      answers: [],
      revision: a.revision,
    });
    assert.equal(r.status, 200);
    a = r.body.data;
    const equal = questions(a.criteriaCodes).map((pair) => ({
      ...pair,
      preferred: 'EQUAL',
      intensity: 1,
    }));
    assert.equal(
      (
        await call('put', '/' + a.id).send({
          name: a.name,
          criteriaCodes: a.criteriaCodes,
          answers: equal,
          revision: 0,
        })
      ).status,
      409,
    );
    r = await call('put', '/' + a.id).send({
      name: a.name,
      criteriaCodes: a.criteriaCodes,
      answers: equal,
      revision: a.revision,
    });
    assert.equal(r.status, 200);
    a = r.body.data;
    r = await call('post', '/' + a.id + '/calculate').send({
      revision: a.revision,
    });
    assert.equal(r.status, 200);
    a = r.body.data;
    assert.equal(a.result.consistency.consistent, true);
    a.result.weights.forEach((w) =>
      assert.ok(Math.abs(w.weight - 0.2) < 1e-12),
    );
    r = await call('post', '/' + a.id + '/activate').send({
      revision: a.revision,
    });
    assert.equal(r.status, 200);
    a = r.body.data;
    assert.equal(a.status, 'ACTIVE');
    assert.equal(a.editable, false);
    assert.ok(a.publishedAt);
    assert.equal((await call('get', '/active')).body.data.id, a.id);
    assert.equal(
      (
        await call('put', '/' + a.id).send({
          name: 'Edit aktif',
          criteriaCodes: a.criteriaCodes,
          answers: equal,
          revision: a.revision,
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await call('post', '/' + a.id + '/calculate').send({
          revision: a.revision,
        })
      ).status,
      409,
    );
    r = await call('post', '/' + a.id + '/clone').send({});
    assert.equal(r.status, 201);
    let b = r.body.data;
    assert.equal(b.status, 'DRAFT');
    assert.equal(b.parentId, a.id);
    assert.equal(b.version, a.version + 1);
    assert.equal(b.answers.length, 10);
    assert.equal(b.result, null);
    const oldResult = a.result;
    r = await call('post', '/' + b.id + '/calculate').send({
      revision: b.revision,
    });
    assert.equal(r.status, 200);
    b = r.body.data;
    r = await call('post', '/' + b.id + '/activate').send({
      revision: b.revision,
    });
    assert.equal(r.status, 200);
    b = r.body.data;
    assert.equal((await call('get', '/active')).body.data.id, b.id);
    a = (await call('get', '/' + a.id)).body.data;
    assert.equal(a.status, 'INACTIVE');
    assert.deepEqual(a.result, oldResult);
    assert.equal(a.editable, false);
    assert.equal(
      (
        await call('put', '/' + a.id).send({
          name: 'Edit nonaktif',
          criteriaCodes: a.criteriaCodes,
          answers: equal,
          revision: a.revision,
        })
      ).status,
      409,
    );
    const list = await call('get').query({ status: 'ACTIVE' });
    assert.equal(list.status, 200);
    assert.equal(list.body.meta.total, 1);
    assert.equal(list.body.data[0].id, b.id);
    r = await call('post', '/' + b.id + '/deactivate').send({
      revision: b.revision,
    });
    assert.equal(r.status, 200);
    b = r.body.data;
    assert.equal((await call('get', '/active')).body.data, null);
    r = await call('post', '/' + a.id + '/activate').send({
      revision: a.revision,
    });
    assert.equal(r.status, 200);
    a = r.body.data;
    assert.deepEqual(a.result, oldResult);
    r = await call('post').send({
      name: 'Inconsistent test',
      criteriaCodes: ['C1', 'C2', 'C3'],
    });
    assert.equal(r.status, 201);
    let bad = r.body.data;
    const answers = [
      { left: 'C1', right: 'C2', preferred: 'LEFT', intensity: 9 },
      { left: 'C1', right: 'C3', preferred: 'RIGHT', intensity: 9 },
      { left: 'C2', right: 'C3', preferred: 'LEFT', intensity: 9 },
    ];
    r = await call('put', '/' + bad.id).send({
      name: bad.name,
      criteriaCodes: bad.criteriaCodes,
      answers,
      revision: bad.revision,
    });
    assert.equal(r.status, 200);
    bad = r.body.data;
    r = await call('post', '/' + bad.id + '/calculate').send({
      revision: bad.revision,
    });
    assert.equal(r.status, 200);
    bad = r.body.data;
    assert.equal(bad.result.consistency.consistent, false);
    assert.equal(
      (
        await call('post', '/' + bad.id + '/activate').send({
          revision: bad.revision,
        })
      ).status,
      422,
    );
    assert.equal((await call('get', '/active')).body.data.id, a.id);
    const duplicate = [answers[0], answers[0]];
    assert.equal(
      (
        await call('put', '/' + bad.id).send({
          name: bad.name,
          criteriaCodes: bad.criteriaCodes,
          answers: duplicate,
          revision: bad.revision,
        })
      ).status,
      422,
    );
    // Draft bisa dihapus, tetapi model published dan draft yang dirujuk tidak bisa.
    assert.equal(
      (await call('delete', '/' + a.id).send({ revision: a.revision })).status,
      409,
    );
    assert.equal(
      (await call('delete', '/' + b.id).send({ revision: b.revision })).status,
      409,
    );
    r = await call('post').send({ name: 'Delete draft test' });
    assert.equal(r.status, 201);
    const removable = r.body.data;
    assert.equal(
      (
        await call('delete', '/' + removable.id).send({
          revision: removable.revision + 1,
        })
      ).status,
      409,
    );
    assert.equal(
      (await call('delete', '/' + removable.id).send({})).status,
      422,
    );
    const childResult = await call('post', '/' + removable.id + '/clone').send(
      {},
    );
    assert.equal(childResult.status, 201);
    const child = childResult.body.data;
    assert.equal(
      (
        await call('delete', '/' + removable.id).send({
          revision: removable.revision,
        })
      ).status,
      409,
    );
    assert.equal(
      (await call('delete', '/' + child.id).send({ revision: child.revision }))
        .status,
      204,
    );
    assert.equal(
      (
        await call('delete', '/' + removable.id).send({
          revision: removable.revision,
        })
      ).status,
      204,
    );
    assert.equal((await call('get', '/' + removable.id)).status, 404);
    assert.equal(
      (
        await call('delete', '/' + removable.id).send({
          revision: removable.revision,
        })
      ).status,
      404,
    );
    assert.equal(
      (await call('delete', '/' + bad.id).send({ revision: bad.revision }))
        .status,
      204,
    );
    assert.equal((await call('get').query({ sort: 'result' })).status, 422);
    assert.equal((await call('get', '/' + randomUUID())).status, 404);
  } finally {
    await outer.rollback();
    if (sessions.length) await Session.destroy({ where: { id: sessions } });
    await fixtures.cleanup();
    await db.close();
  }
});
