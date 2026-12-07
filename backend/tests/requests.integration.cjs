const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
test('MariaDB HTTP: permohonan, kepemilikan, nominal, revisi, ajukan dan monitoring', async () => {
  const env = require('../src/config/env');
  const {
    db,
    Request,
    RequestEvent,
    Division,
    TransactionType,
    ImportanceLevel,
  } = require('../src/models');
  const fixtures =
    await require('./helpers/authFixtures.cjs').createAuthFixtures();
  const conditions =
    await require('./helpers/conditionFixtures.cjs').createConditionFixtures();
  const app = require('../src/app').createApp({
    env: { ...env, NODE_ENV: 'test' },
    service: require('../src/services/authService').createAuthService(
      require('../src/repositories/authRepository'),
      env,
    ),
    requestService:
      require('../src/services/requestService').createRequestService(
        require('../src/repositories/requestRepository'),
      ),
  });
  const client = request(app),
    tokens = {},
    ids = [],
    d = randomUUID(),
    other = randomUUID(),
    t = randomUUID();
  try {
    const score = (await ImportanceLevel.findOne()).score;
    await Division.bulkCreate([
      { id: d, code: 'TEST_' + d.slice(0, 8), name: 'Test requests' },
      { id: other, code: 'TEST_' + other.slice(0, 8), name: 'Other requests' },
    ]);
    await TransactionType.create({
      id: t,
      code: 'TEST_' + t.slice(0, 8),
      name: 'Test transaction',
      divisionId: d,
      importanceScore: score,
    });
    for (const role of ['PEMOHON', 'KEUANGAN', 'ADMINISTRATOR']) {
      const res = await client
        .post('/api/v1/auth/login')
        .set('Origin', env.origins[0])
        .send(fixtures.credentials(role));
      assert.equal(res.status, 200);
      tokens[role] = res.body.data.accessToken;
    }
    const call = (role, method, path = '') =>
      client[method]('/api/v1/requests' + path).auth(tokens[role], {
        type: 'bearer',
      });
    assert.equal((await client.get('/api/v1/requests')).status, 401);
    const options = await call('PEMOHON', 'get', '/options');
    assert.equal(options.status, 200);
    assert.ok(options.body.data.transactionTypes.some((x) => x.id === t));
    const body = {
      name: 'Test need %',
      divisionId: d,
      transactionTypeId: t,
      amount: '1234567890123456.78',
      neededDate: '2026-11-30',
      activity: 'Test activity',
      impactRuleId: conditions.impactRuleId,
      substituteRuleId: conditions.substituteRuleId,
    };
    for (const invalid of [
      { amount: '0' },
      { amount: '1e3' },
      { amount: '10.123' },
      { amount: '10000000000000000' },
      { neededDate: '2026-02-30' },
      { userId: randomUUID() },
      { status: 'SUBMITTED' },
      { impact: '' },
    ])
      assert.equal(
        (await call('PEMOHON', 'post').send({ ...body, ...invalid })).status,
        422,
      );
    assert.equal(
      (await call('PEMOHON', 'post').send({ ...body, divisionId: other }))
        .status,
      422,
    );
    assert.equal((await call('KEUANGAN', 'post').send(body)).status, 403);
    let res = await call('PEMOHON', 'post').send(body);
    assert.equal(res.status, 201);
    const id = res.body.data.id;
    ids.push(id);
    assert.equal(res.body.data.status, 'DRAFT');
    assert.equal(res.body.data.revision, 0);
    const stored = await Request.findByPk(id);
    assert.equal(String(stored.amount), body.amount);
    assert.equal(stored.neededDate, body.neededDate);
    res = await call('PEMOHON', 'get', '/' + id);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.applicant.passwordHash, undefined);
    assert.equal(res.body.data.amount, body.amount);
    res = await call('ADMINISTRATOR', 'get', '/' + id);
    assert.equal(res.status, 200);
    assert.equal(
      (
        await call('ADMINISTRATOR', 'put', '/' + id).send({
          ...body,
          revision: 0,
        })
      ).status,
      404,
    );
    assert.equal(
      (await call('ADMINISTRATOR', 'delete', '/' + id).send({ revision: 0 }))
        .status,
      404,
    );
    assert.equal(
      (
        await call('ADMINISTRATOR', 'post', '/' + id + '/submit').send({
          revision: 0,
        })
      ).status,
      404,
    );
    assert.equal((await call('PEMOHON', 'get', '?scope=all')).status, 403);
    for (const role of ['KEUANGAN', 'ADMINISTRATOR']) {
      res = await call(role, 'get', '?scope=all&search=Test%20need%20%25');
      assert.equal(res.status, 200);
      assert.ok(res.body.data.some((x) => x.id === id));
    }
    res = await call('ADMINISTRATOR', 'get');
    assert.equal(res.status, 200);
    assert.ok(!res.body.data.some((x) => x.id === id));
    assert.equal(
      (
        await call('PEMOHON', 'put', '/' + id).send({
          ...body,
          amount: '0.01',
          revision: 0,
        })
      ).status,
      200,
    );
    assert.equal(
      (await call('PEMOHON', 'put', '/' + id).send({ ...body, revision: 0 }))
        .status,
      409,
    );
    const concurrent = await Promise.all([
      call('PEMOHON', 'post', '/' + id + '/submit').send({ revision: 1 }),
      call('PEMOHON', 'put', '/' + id).send({
        ...body,
        amount: '0.02',
        revision: 1,
      }),
    ]);
    assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
    res = await call('PEMOHON', 'get', '/' + id);
    if (res.body.data.status === 'DRAFT') {
      assert.equal(
        (
          await call('PEMOHON', 'post', '/' + id + '/submit').send({
            revision: res.body.data.revision,
          })
        ).status,
        200,
      );
      res = await call('PEMOHON', 'get', '/' + id);
    }
    assert.equal(res.body.data.status, 'SUBMITTED');
    assert.ok(res.body.data.submittedAt);
    assert.equal(res.body.data.history.length, 1);
    assert.equal(res.body.data.history[0].action, 'SUBMIT');
    assert.equal(
      res.body.data.history[0].snapshot.amount,
      res.body.data.amount,
    );
    const revision = res.body.data.revision;
    assert.equal(
      (await call('PEMOHON', 'put', '/' + id).send({ ...body, revision }))
        .status,
      409,
    );
    assert.equal(
      (await call('PEMOHON', 'delete', '/' + id).send({ revision })).status,
      409,
    );
    assert.equal(
      (await call('PEMOHON', 'post', '/' + id + '/submit').send({ revision }))
        .status,
      409,
    );
    res = await call('ADMINISTRATOR', 'post').send({
      ...body,
      name: 'Admin draft',
    });
    assert.equal(res.status, 201);
    ids.push(res.body.data.id);
    const adminId = res.body.data.id;
    assert.equal((await call('PEMOHON', 'get', '/' + adminId)).status, 404);
    assert.equal(
      (
        await call('PEMOHON', 'put', '/' + adminId).send({
          ...body,
          revision: 0,
        })
      ).status,
      404,
    );
    assert.equal((await call('KEUANGAN', 'get', '/' + adminId)).status, 200);
    assert.equal(
      (
        await call('ADMINISTRATOR', 'put', '/' + adminId).send({
          ...body,
          revision: 0,
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await call('ADMINISTRATOR', 'delete', '/' + adminId).send({
          revision: 1,
        })
      ).status,
      204,
    );
    assert.equal(
      (await call('ADMINISTRATOR', 'get', '/' + adminId)).status,
      404,
    );
    assert.equal(
      (await call('PEMOHON', 'get', '?sort=passwordHash')).status,
      422,
    );
    assert.equal((await call('PEMOHON', 'get', '?pageSize=101')).status, 422);
  } finally {
    await RequestEvent.destroy({ where: { requestId: ids } });
    await Request.destroy({ where: { id: ids } });
    await TransactionType.destroy({ where: { id: t } });
    await Division.destroy({ where: { id: [d, other] } });
    await conditions.cleanup();
    await fixtures.cleanup();
    await db.close();
  }
});
