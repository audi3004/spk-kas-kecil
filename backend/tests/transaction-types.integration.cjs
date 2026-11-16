const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
test('MariaDB HTTP: jenis transaksi, skala referensi, relasi, validasi dan izin', async () => {
  const env = require('../src/config/env');
  const { createAuthFixtures } = require('./helpers/authFixtures.cjs');
  const fixtures = await createAuthFixtures();
  const {
    db,
    Division,
    TransactionType,
    ImportanceLevel,
    Session,
  } = require('../src/models');
  const { createApp } = require('../src/app');
  const { createAuthService } = require('../src/services/authService');
  const { createDivisionService } = require('../src/services/divisionService');
  const {
    createTransactionTypeService,
  } = require('../src/services/transactionTypeService');
  const auth = createAuthService(
    require('../src/repositories/authRepository'),
    env,
  );
  const app = createApp({
    env: { ...env, NODE_ENV: 'test' },
    service: auth,
    divisionService: createDivisionService(
      require('../src/repositories/divisionRepository'),
    ),
    transactionTypeService: createTransactionTypeService(
      require('../src/repositories/transactionTypeRepository'),
    ),
    ready: () => db.authenticate(),
  });
  const client = request(app),
    sessions = [],
    ids = [],
    divisionIds = [];
  const tag = 'TEST-' + randomUUID().slice(0, 8).toUpperCase();
  try {
    assert.equal((await client.get('/api/v1/transaction-types')).status, 401);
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
      for (const [method, path] of [
        ['get', '/transaction-types'],
        ['get', '/transaction-types/options'],
        ['get', '/transaction-types/' + randomUUID()],
        ['post', '/transaction-types'],
        ['put', '/transaction-types/' + randomUUID()],
        ['delete', '/transaction-types/' + randomUUID()],
        ['get', '/importance-levels'],
      ]) {
        const operation = client[method]('/api/v1' + path);
        assert.equal(
          (await operation.auth(access, { type: 'bearer' })).status,
          403,
        );
      }
    }
    const call = (method, path = '/transaction-types') => {
      const operation = client[method]('/api/v1' + path);
      return operation.auth(token, { type: 'bearer' });
    };
    const levels = await call('get', '/importance-levels');
    assert.equal(levels.status, 200);
    assert.deepEqual(
      levels.body.data.map((l) => [l.score, l.name]),
      [
        [5, 'Sangat penting'],
        [4, 'Penting'],
        [3, 'Cukup penting'],
        [2, 'Kurang penting'],
        [1, 'Prioritas rendah'],
      ],
    );
    assert.equal(
      (
        await call('post', '/importance-levels').send({
          score: 6,
          name: 'Invalid',
        })
      ).status,
      404,
    );
    const options = await call('get', '/transaction-types/options');
    assert.equal(options.status, 200);
    assert.equal(options.body.data.importanceLevels.length, 5);
    assert.ok(options.body.data.divisions.length >= 6);
    for (let n = 0; n < 2; n++) {
      const d = await Division.create({
        id: randomUUID(),
        code: tag + '-D' + n,
        name: tag + ' Bagian ' + n,
      });
      divisionIds.push(d.id);
    }
    const body = {
      code: tag + '-A',
      divisionId: divisionIds[0],
      name: tag + ' % literal',
      example: 'Contoh penggunaan',
      importanceScore: 5,
    };
    const created = await call('post').send({
      ...body,
      code: body.code.toLowerCase(),
    });
    assert.equal(created.status, 201);
    ids.push(created.body.data.id);
    const id = created.body.data.id;
    assert.equal(created.body.data.code, body.code);
    assert.equal(created.body.data.division.id, divisionIds[0]);
    assert.equal(created.body.data.importanceLevel.score, 5);
    const second = await call('post').send({
      ...body,
      code: tag + '-B',
      name: tag + ' Kedua',
      importanceScore: 3,
    });
    assert.equal(second.status, 201);
    ids.push(second.body.data.id);
    assert.equal((await call('post').send(body)).status, 409);
    for (const changed of [
      { importanceScore: 0 },
      { importanceScore: 6 },
      { importanceScore: 1.5 },
      { importanceScore: '5' },
      { divisionId: 'bad' },
      { name: ' ' },
      { code: 'BAD CODE' },
      { example: 'x'.repeat(501) },
      { role: 'ADMINISTRATOR' },
    ])
      assert.equal(
        (
          await call('post').send({
            ...body,
            ...changed,
            code: changed.code || tag + '-X',
          })
        ).status,
        422,
      );
    assert.equal(
      (
        await call('post').send({
          ...body,
          code: tag + '-X',
          divisionId: randomUUID(),
        })
      ).status,
      422,
    );
    assert.equal(
      (await call('delete', '/divisions/' + divisionIds[0])).status,
      409,
    );
    const list = await call('get').query({
      search: tag,
      divisionId: divisionIds[0],
      sort: 'code',
      direction: 'ASC',
      pageSize: 1,
    });
    assert.equal(list.status, 200);
    assert.equal(list.body.meta.total, 2);
    assert.equal(list.body.meta.totalPages, 2);
    assert.equal(list.body.data[0].id, id);
    const page2 = await call('get').query({
      search: tag,
      divisionId: divisionIds[0],
      sort: 'code',
      direction: 'ASC',
      pageSize: 1,
      page: 2,
    });
    assert.equal(page2.body.data[0].id, second.body.data.id);
    const filtered = await call('get').query({
      divisionId: divisionIds[0],
      importanceScore: 3,
    });
    assert.equal(filtered.body.meta.total, 1);
    assert.equal(filtered.body.data[0].id, second.body.data.id);
    const literal = await call('get').query({
      search: '%',
      divisionId: divisionIds[0],
    });
    assert.equal(literal.body.meta.total, 1);
    assert.equal(literal.body.data[0].id, id);
    for (const query of [
      { sort: 'division.name' },
      { pageSize: 101 },
      { page: 0 },
      { importanceScore: 6 },
      { divisionId: 'bad' },
      { unknown: 1 },
    ])
      assert.equal((await call('get').query(query)).status, 422);
    assert.equal(
      (await call('get', '/transaction-types/' + id)).body.data.id,
      id,
    );
    const updated = await call('put', '/transaction-types/' + id).send({
      ...body,
      divisionId: divisionIds[1],
      importanceScore: 4,
      example: '',
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.division.id, divisionIds[1]);
    assert.equal(updated.body.data.importanceLevel.score, 4);
    assert.equal(updated.body.data.example, null);
    assert.equal(
      (
        await call('put', '/transaction-types/' + id).send({
          ...body,
          code: tag + '-B',
        })
      ).status,
      409,
    );
    assert.equal(
      (await call('put', '/transaction-types/' + randomUUID()).send(body))
        .status,
      404,
    );
    assert.equal((await call('get', '/transaction-types/invalid')).status, 422);
    assert.equal(
      (await call('delete', '/transaction-types/' + id)).status,
      204,
    );
    assert.equal((await call('get', '/transaction-types/' + id)).status, 404);
    assert.equal(
      (await call('delete', '/transaction-types/' + id)).status,
      404,
    );
    assert.equal(await ImportanceLevel.count(), 5);
  } finally {
    if (ids.length) await TransactionType.destroy({ where: { id: ids } });
    if (divisionIds.length)
      await Division.destroy({ where: { id: divisionIds } });
    if (sessions.length) await Session.destroy({ where: { id: sessions } });
    await fixtures.cleanup();
    await db.close();
  }
});
