const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
test('MariaDB HTTP: CRUD divisi/bagian, validasi, pagination dan izin', async () => {
  const env = require('../src/config/env');
  const { createAuthFixtures } = require('./helpers/authFixtures.cjs');
  const fixtures = await createAuthFixtures();
  const { db, Division, Session } = require('../src/models');
  const { createApp } = require('../src/app');
  const { createAuthService } = require('../src/services/authService');
  const { createDivisionService } = require('../src/services/divisionService');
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
    ready: () => db.authenticate(),
  });
  const client = request(app);
  const sessions = [],
    ids = [];
  const tag = 'TEST-' + randomUUID().slice(0, 8).toUpperCase();
  try {
    assert.equal((await request(app).get('/api/v1/ready')).status, 200);
    assert.equal((await request(app).get('/api/v1/divisions')).status, 401);
    let token;
    for (const role of ['ADMINISTRATOR', 'PEMOHON', 'KEUANGAN']) {
      const r = await request(app)
        .post('/api/v1/auth/login')
        .set('Origin', env.origins[0])
        .send({
          ...fixtures.credentials(role),
        });
      assert.equal(r.status, 200);
      sessions.push(
        (await auth.authenticate(r.body.data.accessToken)).sessionId,
      );
      if (role === 'ADMINISTRATOR') {
        token = r.body.data.accessToken;
        continue;
      }
      for (const [verb, url] of [
        ['get', '/'],
        ['get', '/' + randomUUID()],
        ['post', '/'],
        ['put', '/' + randomUUID()],
        ['delete', '/' + randomUUID()],
      ])
        assert.equal(
          (
            await client[verb]('/api/v1/divisions' + url).auth(
              r.body.data.accessToken,
              { type: 'bearer' },
            )
          ).status,
          403,
        );
    }
    const call = (method, url = '') =>
      client[method]('/api/v1/divisions' + url).auth(token, { type: 'bearer' });
    const a = await call('post').send({
      code: tag.toLowerCase() + '-A',
      name: tag + ' % literal',
      description: ' Keterangan uji ',
    });
    assert.equal(a.status, 201);
    ids.push(a.body.data.id);
    assert.equal(a.body.data.code, tag + '-A');
    assert.equal(a.body.data.description, 'Keterangan uji');
    const b = await call('post').send({
      code: tag + '-B',
      name: tag + ' Kedua',
    });
    assert.equal(b.status, 201);
    ids.push(b.body.data.id);
    assert.equal(b.body.data.description, null);
    assert.equal(
      (
        await call('post').send({
          code: tag.toLowerCase() + '-A',
          name: 'Duplikat',
        })
      ).status,
      409,
    );
    for (const body of [
      { code: ' ', name: 'Nama' },
      { code: 'BAD CODE', name: 'Nama' },
      { code: 'X', name: ' ' },
      { code: 'X', name: 'Nama', description: 'x'.repeat(501) },
      { code: 'X', name: 'Nama', userId: randomUUID() },
    ])
      assert.equal((await call('post').send(body)).status, 422);
    const list = await call('get').query({
      search: tag,
      page: 1,
      pageSize: 1,
      sort: 'code',
      direction: 'ASC',
    });
    assert.equal(list.status, 200);
    assert.equal(list.body.meta.total, 2);
    assert.equal(list.body.meta.totalPages, 2);
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.data[0].id, a.body.data.id);
    const next = await call('get').query({
      search: tag,
      page: 2,
      pageSize: 1,
      sort: 'code',
      direction: 'ASC',
    });
    assert.equal(next.body.data[0].id, b.body.data.id);
    const literal = await call('get').query({ search: '%' });
    assert.equal(literal.status, 200);
    assert.ok(literal.body.data.some((d) => d.id === a.body.data.id));
    assert.ok(
      literal.body.data.every(
        (d) => d.code.includes('%') || d.name.includes('%'),
      ),
    );
    for (const query of [
      { sort: 'passwordHash' },
      { pageSize: 101 },
      { page: 0 },
      { unknown: 'x' },
    ])
      assert.equal((await call('get').query(query)).status, 422);
    assert.equal(
      (await call('get', '/' + a.body.data.id)).body.data.id,
      a.body.data.id,
    );
    const updated = await call('put', '/' + a.body.data.id).send({
      code: tag + '-A',
      name: tag + ' Diperbarui',
      description: '',
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.name, tag + ' Diperbarui');
    assert.equal(updated.body.data.description, null);
    assert.equal(
      (
        await call('put', '/' + a.body.data.id).send({
          code: tag + '-B',
          name: 'Konflik',
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await call('put', '/' + randomUUID()).send({
          code: tag + '-C',
          name: 'Hilang',
        })
      ).status,
      404,
    );
    assert.equal((await call('delete', '/' + a.body.data.id)).status, 204);
    assert.equal((await call('get', '/' + a.body.data.id)).status, 404);
    assert.equal((await call('delete', '/' + a.body.data.id)).status, 404);
    assert.equal((await call('get', '/invalid')).status, 422);
  } finally {
    if (ids.length) await Division.destroy({ where: { id: ids } });
    if (sessions.length) await Session.destroy({ where: { id: sessions } });
    await fixtures.cleanup();
    await db.close();
  }
});
