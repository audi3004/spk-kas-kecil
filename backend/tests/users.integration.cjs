const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const request = require('supertest');
const bcrypt = require('bcrypt');
test('MariaDB HTTP: tambah/ubah pengguna, hak akses, status, reset password dan sesi', async () => {
  const env = require('../src/config/env');
  const { db, User, Session } = require('../src/models');
  const { createAuthFixtures } = require('./helpers/authFixtures.cjs');
  const fixtures = await createAuthFixtures();
  const { createAuthService } = require('../src/services/authService');
  const { createUserService } = require('../src/services/userService');
  const { createApp } = require('../src/app');
  const authRepo = require('../src/repositories/authRepository');
  const auth = createAuthService(authRepo, env);
  const app = createApp({
    env: { ...env, NODE_ENV: 'test' },
    service: auth,
    userService: createUserService(
      require('../src/repositories/userRepository'),
    ),
  });
  const client = request(app);
  const ids = [];
  const tag = 'u_' + randomUUID().slice(0, 8);
  const password = randomBytes(18).toString('base64url'),
    newPassword = randomBytes(18).toString('base64url');
  let token, actorId;
  const login = (credentials) =>
    client
      .post('/api/v1/auth/login')
      .set('Origin', env.origins[0])
      .send(credentials);
  try {
    assert.equal((await client.get('/api/v1/users')).status, 401);
    for (const role of ['ADMINISTRATOR', 'PEMOHON', 'KEUANGAN']) {
      const res = await login(fixtures.credentials(role));
      assert.equal(res.status, 200);
      const access = res.body.data.accessToken;
      if (role === 'ADMINISTRATOR') {
        token = access;
        actorId = res.body.data.user.id;
        continue;
      }
      for (const [method, path] of [
        ['get', ''],
        ['get', '/options'],
        ['get', '/' + randomUUID()],
        ['post', ''],
        ['put', '/' + randomUUID()],
        ['post', '/' + randomUUID() + '/reset-password'],
      ]) {
        const operation = client[method]('/api/v1/users' + path);
        assert.equal(
          (await operation.auth(access, { type: 'bearer' })).status,
          403,
        );
      }
    }
    const call = (method, path = '') => {
      const operation = client[method]('/api/v1/users' + path);
      return operation.auth(token, { type: 'bearer' });
    };
    const safe = (data) => {
      assert.equal(data.passwordHash, undefined);
      assert.equal(data.password, undefined);
      assert.equal(data.refreshToken, undefined);
    };
    const options = await call('get', '/options');
    assert.equal(options.status, 200);
    assert.equal(options.body.data.roles.length, 3);
    assert.ok(
      options.body.data.roles
        .find((r) => r.code === 'ADMINISTRATOR')
        .menus.includes('Pengguna & Hak Akses'),
    );
    const self = (await call('get', '/' + actorId)).body.data;
    for (const change of [{ active: false }, { roleCode: 'KEUANGAN' }])
      assert.equal(
        (
          await call('put', '/' + actorId).send({
            username: self.username,
            name: self.name,
            roleCode: self.roleCode,
            active: self.active,
            revision: self.revision,
            ...change,
          })
        ).status,
        409,
      );
    const body = {
      username: tag + '_user',
      name: 'Pengguna Uji %',
      password,
      roleCode: 'PEMOHON',
      active: true,
    };
    let res = await call('post').send(body);
    assert.equal(res.status, 201);
    let target = res.body.data;
    ids.push(target.id);
    safe(target);
    assert.equal(target.revision, 0);
    assert.ok(
      await bcrypt.compare(
        password,
        (await User.findByPk(target.id)).passwordHash,
      ),
    );
    assert.equal(
      (
        await call('post').send({
          ...body,
          username: body.username.toUpperCase(),
        })
      ).status,
      409,
    );
    for (const changed of [
      { roleCode: 'SUPERADMIN' },
      { username: 'bad user' },
      { password: 'short' },
      { active: 'false' },
      { id: randomUUID() },
    ])
      assert.equal(
        (await call('post').send({ ...body, ...changed })).status,
        422,
      );
    let list = await call('get').query({
      search: tag,
      roleCode: 'PEMOHON',
      active: 'true',
      pageSize: 1,
    });
    assert.equal(list.status, 200);
    assert.equal(list.body.meta.total, 1);
    safe(list.body.data[0]);
    for (const query of [
      { sort: 'passwordHash' },
      { active: 'yes' },
      { pageSize: 101 },
      { roleCode: 'SUPERADMIN' },
      { userId: actorId },
    ])
      assert.equal((await call('get').query(query)).status, 422);
    assert.equal((await call('get', '/invalid')).status, 422);
    assert.equal((await call('get', '/' + randomUUID())).status, 404);
    const fields = (user) => ({
      username: user.username,
      name: user.name,
      roleCode: user.roleCode,
      active: user.active,
      revision: user.revision,
    });
    const first = await login({ username: target.username, password });
    assert.equal(first.status, 200);
    assert.equal(
      (
        await client
          .get('/api/v1/access/pemohon')
          .auth(first.body.data.accessToken, { type: 'bearer' })
      ).status,
      200,
    );
    res = await call('put', '/' + target.id).send({
      ...fields(target),
      roleCode: 'KEUANGAN',
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.sessionsRevoked, true);
    target = res.body.data;
    safe(target);
    assert.equal(
      (
        await client
          .get('/api/v1/auth/me')
          .auth(first.body.data.accessToken, { type: 'bearer' })
      ).status,
      401,
    );
    assert.equal(
      (
        await client
          .post('/api/v1/auth/refresh')
          .set('Origin', env.origins[0])
          .set('Cookie', first.headers['set-cookie'][0].split(';')[0])
      ).status,
      401,
    );
    const second = await login({ username: target.username, password });
    assert.equal(second.status, 200);
    assert.equal(
      (
        await client
          .get('/api/v1/access/keuangan')
          .auth(second.body.data.accessToken, { type: 'bearer' })
      ).status,
      200,
    );
    res = await call('put', '/' + target.id).send({
      ...fields(target),
      name: 'Nama baru',
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.sessionsRevoked, false);
    target = res.body.data;
    assert.equal(
      (
        await client
          .get('/api/v1/auth/me')
          .auth(second.body.data.accessToken, { type: 'bearer' })
      ).body.data.name,
      'Nama baru',
    );
    res = await call('put', '/' + target.id).send({
      ...fields(target),
      active: false,
    });
    assert.equal(res.status, 200);
    target = res.body.data;
    assert.equal(
      (await login({ username: target.username, password })).status,
      401,
    );
    assert.equal(
      (
        await client
          .get('/api/v1/auth/me')
          .auth(second.body.data.accessToken, { type: 'bearer' })
      ).status,
      401,
    );
    res = await call('put', '/' + target.id).send({
      ...fields(target),
      active: true,
    });
    assert.equal(res.status, 200);
    target = res.body.data;
    assert.equal(
      (
        await client
          .get('/api/v1/auth/me')
          .auth(second.body.data.accessToken, { type: 'bearer' })
      ).status,
      401,
    );
    const third = await login({ username: target.username, password });
    assert.equal(third.status, 200);
    const staleLoginUser = await User.findByPk(target.id);
    res = await call('post', '/' + target.id + '/reset-password').send({
      revision: target.revision,
      password: newPassword,
    });
    assert.equal(res.status, 200);
    target = res.body.data;
    safe(target);
    assert.equal(res.body.meta.sessionsRevoked, true);
    assert.equal(
      (await login({ username: target.username, password })).status,
      401,
    );
    assert.equal(
      (
        await client
          .get('/api/v1/auth/me')
          .auth(third.body.data.accessToken, { type: 'bearer' })
      ).status,
      401,
    );
    const raceId = randomUUID();
    assert.equal(
      await authRepo.createSession(
        {
          id: raceId,
          userId: target.id,
          tokenHash: '0'.repeat(64),
          expiresAt: new Date(Date.now() + 60000),
        },
        staleLoginUser,
      ),
      false,
    );
    assert.equal(await Session.count({ where: { id: raceId } }), 0);
    const fourth = await login({
      username: target.username,
      password: newPassword,
    });
    assert.equal(fourth.status, 200);
    const oldUsername = target.username;
    res = await call('put', '/' + target.id).send({
      ...fields(target),
      username: tag + '_changed',
    });
    assert.equal(res.status, 200);
    target = res.body.data;
    assert.equal(res.body.meta.sessionsRevoked, true);
    assert.equal(
      (
        await client
          .get('/api/v1/auth/me')
          .auth(fourth.body.data.accessToken, { type: 'bearer' })
      ).status,
      401,
    );
    assert.equal(
      (await login({ username: oldUsername, password: newPassword })).status,
      401,
    );
    assert.equal(
      (await login({ username: target.username, password: newPassword }))
        .status,
      200,
    );
    assert.equal(
      (
        await call('put', '/' + target.id).send({
          ...fields(target),
          revision: 0,
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await call('post', '/' + target.id + '/reset-password').send({
          revision: 0,
          password: newPassword,
        })
      ).status,
      409,
    );
    assert.equal(
      (await call('put', '/' + randomUUID()).send(fields(target))).status,
      404,
    );
    assert.equal((await call('delete', '/' + target.id)).status, 404);
    const selfPassword = randomBytes(18).toString('base64url');
    res = await call('post', '/' + actorId + '/reset-password').send({
      revision: self.revision,
      password: selfPassword,
    });
    assert.equal(res.status, 200);
    safe(res.body.data);
    assert.equal(
      (await client.get('/api/v1/auth/me').auth(token, { type: 'bearer' }))
        .status,
      401,
    );
    assert.equal(
      (await login({ username: self.username, password: selfPassword })).status,
      200,
    );
  } finally {
    if (ids.length) {
      await Session.destroy({ where: { userId: ids } });
      await User.destroy({ where: { id: ids } });
    }
    await fixtures.cleanup();
    await db.close();
  }
});
