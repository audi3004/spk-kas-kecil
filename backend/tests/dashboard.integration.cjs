const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const bcrypt = require('bcrypt');
const request = require('supertest');
test('MariaDB HTTP: dashboard scope, nominal presisi, tanggal Jakarta, antrean dan privasi konfigurasi', async () => {
  const env = require('../src/config/env');
  const {
    db,
    User,
    Role,
    Session,
    Request,
    Division,
    TransactionType,
    ImportanceLevel,
  } = require('../src/models');
  const fixtures =
    await require('./helpers/authFixtures.cjs').createAuthFixtures();
  const now = () => new Date('2026-11-30T16:30:00Z');
  const app = require('../src/app').createApp({
    env: { ...env, NODE_ENV: 'test' },
    service: require('../src/services/authService').createAuthService(
      require('../src/repositories/authRepository'),
      env,
    ),
    dashboardService:
      require('../src/services/dashboardService').createDashboardService(
        require('../src/repositories/dashboardRepository'),
        now,
      ),
  });
  const client = request(app),
    tokens = {},
    actors = {},
    divisionId = randomUUID(),
    typeId = randomUUID(),
    ids = [],
    roleCode = 'DASH_' + randomUUID().slice(0, 8).toUpperCase(),
    userId = randomUUID(),
    username = 'dash_' + randomUUID().slice(0, 8),
    password = randomBytes(18).toString('base64url');
  const call = (role, path = '') =>
    client
      .get('/api/v1/dashboard' + path)
      .auth(tokens[role], { type: 'bearer' });
  const login = (credentials) =>
    client
      .post('/api/v1/auth/login')
      .set('Origin', env.origins[0])
      .send(credentials);
  try {
    for (const role of ['ADMINISTRATOR', 'KEUANGAN', 'PEMOHON']) {
      const res = await login(fixtures.credentials(role));
      assert.equal(res.status, 200);
      tokens[role] = res.body.data.accessToken;
      actors[role] = res.body.data.user;
    }
    assert.equal((await client.get('/api/v1/dashboard')).status, 401);
    assert.equal((await call('PEMOHON', '?scope=all')).status, 422);
    assert.equal(
      (await call('PEMOHON', '?userId=' + actors.ADMINISTRATOR.id)).status,
      422,
    );
    let res = await call('PEMOHON');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.requests.total.count, 0);
    assert.equal(res.body.data.requests.total.amount, '0.00');
    assert.deepEqual(res.body.data.readiness, {});
    const baseAdmin = (await call('ADMINISTRATOR')).body.data,
      baseChecker = (await call('KEUANGAN')).body.data;
    await Division.create({
      id: divisionId,
      code: 'DASH_' + divisionId.slice(0, 8),
      name: 'Dashboard test',
    });
    await TransactionType.create({
      id: typeId,
      code: 'DASH_' + typeId.slice(0, 8),
      name: 'Dashboard type',
      divisionId,
      importanceScore: (await ImportanceLevel.findOne()).score,
    });
    const cases = [
      ['DRAFT', '100.01', '2026-11-30', '2026-10-31T17:00:00Z'],
      ['SUBMITTED', '200.02', '2026-11-29', '2026-11-30T16:29:00Z'],
      ['UNDER_REVIEW', '300.03', '2026-11-30', '2026-05-31T17:00:00Z'],
      ['RETURNED', '400.04', '2026-12-07', '2026-05-31T16:59:59Z'],
      ['VERIFIED', '500.05', '2026-12-08', '2026-09-01T00:00:00Z'],
      ['APPROVED', '600.06', '2026-11-28', '2026-09-01T00:00:00Z'],
      ['REJECTED', '700.07', '2026-11-28', '2026-09-01T00:00:00Z'],
      [
        'SUBMITTED',
        '9999999999999999.99',
        '2026-12-01',
        '2026-09-01T00:00:00Z',
      ],
    ];
    for (const [status, amount, neededDate, created] of cases) {
      const id = randomUUID();
      ids.push(id);
      await Request.create({
        id,
        userId: actors.PEMOHON.id,
        divisionId,
        transactionTypeId: typeId,
        name: 'Dashboard ' + status,
        activity: 'Fixture',
        status,
        amount,
        neededDate,
        impact: 'Legacy impact',
        substitute: 'Legacy substitute',
        revision: 0,
        createdAt: new Date(created),
        updatedAt: new Date(created),
        submittedAt: status === 'DRAFT' ? null : new Date(created),
      });
    }
    res = await call('PEMOHON');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const own = res.body.data.requests;
    assert.equal(res.body.data.businessDate, '2026-11-30');
    assert.equal(own.scope, 'OWN');
    assert.equal(own.total.count, 8);
    assert.equal(own.total.amount, '10000000000002800.27');
    assert.equal(own.submitted.count, 7);
    assert.equal(own.submitted.amount, '10000000000002700.26');
    assert.equal(own.pending.count, 5);
    assert.equal(own.pending.amount, '10000000000001400.13');
    assert.deepEqual(own.deadlines, { overdue: 1, dueSoon: 3 });
    assert.equal(own.due.length, 4);
    assert.equal(own.due[0].neededDate, '2026-11-29');
    assert.ok(own.due.every((row) => row.userId === actors.PEMOHON.id));
    assert.equal(
      own.due.find((r) => r.neededDate === '2026-12-07').daysUntilNeed,
      7,
    );
    assert.equal(own.taskKind, 'APPLICANT');
    assert.equal(own.taskCount, 2);
    assert.ok(own.tasks.every((r) => ['DRAFT', 'RETURNED'].includes(r.status)));
    assert.equal(own.monthly.length, 6);
    assert.equal(own.monthly[0].month, '2026-06');
    assert.equal(own.monthly[0].count, 1, JSON.stringify(own.monthly));
    assert.equal(own.monthly[5].month, '2026-11');
    assert.equal(own.monthly[5].count, 2);
    assert.equal(
      own.monthly.reduce((sum, r) => sum + r.count, 0),
      7,
    );
    assert.equal(own.divisions[0].pendingCount, 5);
    assert.equal(own.divisions[0].pendingAmount, own.pending.amount);
    assert.equal(own.divisions[0].count, 7);
    const admin = (await call('ADMINISTRATOR')).body.data;
    assert.equal(admin.requests.scope, 'ALL');
    assert.equal(
      admin.requests.total.count,
      baseAdmin.requests.total.count + 8,
    );
    assert.equal(admin.requests.taskKind, 'APPROVER');
    assert.equal(admin.requests.taskCount, baseAdmin.requests.taskCount + 1);
    assert.ok(admin.requests.tasks.every((r) => r.status === 'VERIFIED'));
    assert.ok(Object.hasOwn(admin.readiness, 'model'));
    assert.ok(admin.readiness.users);
    assert.ok(admin.readiness.roles);
    assert.equal(admin.readiness.criteria.length, 4);
    const checker = (await call('KEUANGAN')).body.data;
    assert.equal(checker.requests.taskKind, 'CHECKER');
    assert.equal(
      checker.requests.taskCount,
      baseChecker.requests.taskCount + 3,
    );
    assert.ok(
      checker.requests.tasks.every((r) =>
        ['SUBMITTED', 'UNDER_REVIEW'].includes(r.status),
      ),
    );
    assert.deepEqual(checker.readiness, {});
    await Role.create({
      code: roleCode,
      name: 'Dashboard ratings only',
      menuKeys: ['dashboard', 'ratings'],
      requestScope: 'ALL',
      canCreateRequests: false,
      approvalStage: 'NONE',
      active: true,
    });
    await User.create({
      id: userId,
      username,
      name: 'Dashboard isolated',
      passwordHash: await bcrypt.hash(password, 4),
      roleCode,
      active: true,
    });
    const custom = await login({ username, password });
    assert.equal(custom.status, 200);
    tokens.CUSTOM = custom.body.data.accessToken;
    res = await call('CUSTOM');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.requests, null);
    assert.deepEqual(
      res.body.data.readiness.criteria.map((r) => r.code),
      ['C2', 'C3', 'C4', 'C5'],
    );
    assert.equal(res.body.data.readiness.users, undefined);
    assert.equal(res.body.data.readiness.model, undefined);
    await Role.update(
      {
        menuKeys: ['dashboard', 'requests'],
        requestScope: 'ALL',
        canCreateRequests: true,
      },
      { where: { code: roleCode } },
    );
    res = await call('CUSTOM');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.requests.scope, 'ALL');
    assert.equal(res.body.data.requests.taskCount, 0);
    assert.deepEqual(res.body.data.requests.tasks, []);
    await Role.update(
      { menuKeys: ['requests'] },
      { where: { code: roleCode } },
    );
    assert.equal((await call('CUSTOM')).status, 403);
  } finally {
    await Request.destroy({ where: { id: ids } });
    await TransactionType.destroy({ where: { id: typeId } });
    await Division.destroy({ where: { id: divisionId } });
    await Session.destroy({ where: { userId } });
    await User.destroy({ where: { id: userId } });
    await Role.destroy({ where: { code: roleCode } });
    await fixtures.cleanup();
    await db.close();
  }
});
