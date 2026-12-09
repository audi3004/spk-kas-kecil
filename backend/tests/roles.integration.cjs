const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const request = require('supertest');
test('MariaDB HTTP: hak akses dinamis, pembatasan menu, kondisi, sesi dan proteksi administrator', async () => {
  const env = require('../src/config/env');
  const {
    db,
    Role,
    User,
    Session,
    Request,
    Division,
    TransactionType,
    ImportanceLevel,
  } = require('../src/models');
  const fixtures =
    await require('./helpers/authFixtures.cjs').createAuthFixtures();
  const app = require('../src/app').createApp({
    env: { ...env, NODE_ENV: 'test' },
    service: require('../src/services/authService').createAuthService(
      require('../src/repositories/authRepository'),
      env,
    ),
    roleService: require('../src/services/roleService').createRoleService(
      require('../src/repositories/roleRepository'),
    ),
    userService: require('../src/services/userService').createUserService(
      require('../src/repositories/userRepository'),
    ),
    divisionService:
      require('../src/services/divisionService').createDivisionService(
        require('../src/repositories/divisionRepository'),
      ),
    transactionTypeService:
      require('../src/services/transactionTypeService').createTransactionTypeService(
        require('../src/repositories/transactionTypeRepository'),
      ),
    ratingCriterionService:
      require('../src/services/ratingCriterionService').createRatingCriterionService(
        require('../src/repositories/ratingCriterionRepository'),
      ),
    requestService:
      require('../src/services/requestService').createRequestService(
        require('../src/repositories/requestRepository'),
      ),
  });
  const client = request(app),
    ids = [],
    roleCode = 'TEST_' + randomUUID().slice(0, 8).toUpperCase(),
    password = randomBytes(24).toString('base64url'),
    username = 'test_role_' + randomUUID().slice(0, 8);
  let token, otherId, userToken, actorId, role;
  const divisionId = randomUUID(),
    typeId = randomUUID(),
    requestId = randomUUID();
  const login = (credentials) =>
    client
      .post('/api/v1/auth/login')
      .set('Origin', env.origins[0])
      .send(credentials);
  const call = (method, path, access = token) =>
    client[method]('/api/v1' + path).auth(access, { type: 'bearer' });
  const update = async (changes) => {
    const res = await call('put', '/roles/' + roleCode).send({
      name: role.name,
      description: role.description,
      menuKeys: role.menuKeys,
      requestScope: role.requestScope,
      canCreateRequests: role.canCreateRequests,
      approvalStage: role.approvalStage,
      active: role.active,
      revision: role.revision,
      ...changes,
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    role = res.body.data;
  };
  const signIn = async () => {
    const res = await login({ username, password });
    assert.equal(res.status, 200);
    userToken = res.body.data.accessToken;
    return res;
  };
  try {
    let res = await login(fixtures.credentials('ADMINISTRATOR'));
    assert.equal(res.status, 200);
    token = res.body.data.accessToken;
    actorId = res.body.data.user.id;
    res = await login(fixtures.credentials('PEMOHON'));
    otherId = res.body.data.user.id;
    assert.equal((await client.get('/api/v1/roles')).status, 401);
    assert.equal(
      (await call('get', '/roles', res.body.data.accessToken)).status,
      403,
    );
    const catalog = (await call('get', '/roles/catalog')).body.data;
    assert.ok(catalog.some((m) => m.key === 'roles'));
    assert.equal(
      (
        await call('post', '/roles').send({
          code: roleCode,
          name: 'Invalid',
          menuKeys: ['not-real'],
        })
      ).status,
      422,
    );
    const body = {
      code: roleCode,
      name: 'Hak akses tes',
      menuKeys: ['dashboard', 'requests'],
      requestScope: 'OWN',
      canCreateRequests: false,
      active: true,
    };
    res = await call('post', '/roles').send(body);
    assert.equal(res.status, 201);
    role = res.body.data;
    assert.equal((await call('post', '/roles').send(body)).status, 409);
    res = await call('post', '/users').send({
      username,
      name: 'Pengguna hak akses tes',
      password,
      roleCode,
    });
    assert.equal(res.status, 201);
    ids.push(res.body.data.id);
    const options = (await call('get', '/users/options')).body.data.roles;
    assert.ok(options.some((r) => r.code === roleCode && r.name === role.name));
    res = await signIn();
    assert.deepEqual(res.body.data.user.menuKeys, ['dashboard', 'requests']);
    assert.equal(res.body.data.user.roleName, role.name);
    assert.equal((await call('get', '/divisions', userToken)).status, 403);
    assert.equal(
      (await call('get', '/transaction-types', userToken)).status,
      403,
    );
    assert.equal((await call('get', '/users', userToken)).status, 403);
    assert.equal(
      (await call('get', '/requests?scope=all', userToken)).status,
      403,
    );
    assert.equal(
      (
        await call(
          'post',
          '/requests/' + randomUUID() + '/review',
          userToken,
        ).send({})
      ).status,
      403,
    );
    await Division.create({
      id: divisionId,
      code: 'RA_' + divisionId.slice(0, 8),
      name: 'Role fixture',
    });
    await TransactionType.create({
      id: typeId,
      code: 'RA_' + typeId.slice(0, 8),
      name: 'Role fixture',
      divisionId,
      importanceScore: (await ImportanceLevel.findOne()).score,
    });
    await Request.create({
      id: requestId,
      userId: otherId,
      divisionId,
      transactionTypeId: typeId,
      name: 'Permohonan pengguna lain',
      activity: 'Fixture',
      amount: '1000.00',
      neededDate: '2026-12-01',
      impact: 'Legacy',
      substitute: 'Legacy',
      status: 'DRAFT',
      revision: 0,
    });
    assert.equal(
      (await call('get', '/requests/' + requestId, userToken)).status,
      404,
    );
    await update({
      menuKeys: ['dashboard', 'requests', 'divisions', 'ratings'],
      requestScope: 'ALL',
      approvalStage: 'CHECKER',
    });
    assert.equal((await call('get', '/auth/me', userToken)).status, 401);
    await signIn();
    assert.equal((await call('get', '/divisions', userToken)).status, 200);
    assert.equal(
      (await call('get', '/requests/' + requestId, userToken)).status,
      200,
    );
    res = await call('get', '/rating-criteria', userToken);
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.map((r) => r.code),
      ['C2', 'C3', 'C4', 'C5'],
    );
    assert.equal(
      (await call('get', '/rating-criteria/C4', userToken)).status,
      200,
    );
    assert.equal(
      (await call('put', '/rating-criteria/C2', userToken).send({})).status,
      422,
    );
    assert.equal(
      (await call('get', '/transaction-types', userToken)).status,
      200,
    );
    const revision = role.revision;
    await update({
      menuKeys: ['dashboard', 'roles', 'users'],
      approvalStage: 'APPROVER',
    });
    assert.equal(
      (
        await call('put', '/roles/' + roleCode).send({
          ...body,
          code: undefined,
          revision,
        })
      ).status,
      409,
    );
    await signIn();
    assert.equal((await call('get', '/divisions', userToken)).status, 403);
    assert.equal(
      (await call('get', '/transaction-types', userToken)).status,
      403,
    );
    assert.equal((await call('get', '/roles', userToken)).status, 200);
    assert.equal((await call('get', '/users', userToken)).status, 200);
    assert.equal(
      (
        await call('put', '/roles/' + roleCode, userToken).send({
          name: role.name,
          menuKeys: role.menuKeys,
          revision: role.revision,
        })
      ).status,
      409,
    );
    res = await call('post', '/users', userToken).send({
      username: username + '_2',
      name: 'Pengguna delegasi',
      password,
      roleCode: 'PEMOHON',
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    ids.push(res.body.data.id);
    assert.equal(
      (
        await call('delete', '/roles/' + roleCode).send({
          revision: role.revision,
        })
      ).status,
      409,
    );
    for (const code of ['ADMINISTRATOR', 'PEMOHON', 'KEUANGAN'])
      assert.equal(
        (await call('delete', '/roles/' + code).send({ revision: 0 })).status,
        409,
      );
    const admin = (await call('get', '/roles')).body.data.find(
      (r) => r.code === 'ADMINISTRATOR',
    );
    assert.equal(
      (
        await call('put', '/roles/ADMINISTRATOR').send({
          name: 'Locked',
          menuKeys: ['dashboard'],
          revision: admin.revision,
        })
      ).status,
      409,
    );
    await update({ active: false });
    assert.equal((await call('get', '/auth/me', userToken)).status, 401);
    assert.equal((await login({ username, password })).status, 401);
    await update({ active: true });
    await signIn();
    assert.equal((await call('get', '/auth/me', userToken)).status, 200);
    assert.equal(
      (await call('get', '/users/' + actorId)).body.data.roleCode,
      'ADMINISTRATOR',
    );
    await Session.destroy({ where: { userId: ids } });
    await User.destroy({ where: { id: ids } });
    ids.length = 0;
    assert.equal(
      (
        await call('delete', '/roles/' + roleCode).send({
          revision: role.revision,
        })
      ).status,
      204,
    );
  } finally {
    await Request.destroy({ where: { id: requestId } });
    await TransactionType.destroy({ where: { id: typeId } });
    await Division.destroy({ where: { id: divisionId } });
    await Session.destroy({ where: { userId: ids } });
    await User.destroy({ where: { id: ids } });
    await Role.destroy({ where: { code: roleCode } });
    await fixtures.cleanup();
    await db.close();
  }
});
