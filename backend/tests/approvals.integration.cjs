const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
test('MariaDB HTTP: approval Administrator/Keuangan, perubahan fakta, koreksi ulang, audit dan konflik keputusan', async () => {
  const env = require('../src/config/env'),
    models = require('../src/models'),
    { db, Request, RequestEvent, Division, TransactionType, ImportanceLevel } =
      models;
  const fixtures =
    await require('./helpers/authFixtures.cjs').createAuthFixtures();
  const conditions =
    await require('./helpers/conditionFixtures.cjs').createConditionFixtures(
      [
        'Dampak awal pemohon',
        'Dampak hasil pemeriksaan admin',
        'Fakta belum diverifikasi',
        'Revisi setelah valid',
        'Dampak diperbaiki pemohon',
        'Dampak final valid',
        'Ubah final',
      ],
      [
        'Pengganti awal pemohon',
        'Pengganti hasil pemeriksaan admin',
        'Mohon perjelas pengganti yang tersedia',
        'Pengganti final valid',
      ],
    );
  const secondApprover =
    await require('./helpers/authFixtures.cjs').createAuthFixtures();
  const repo = require('../src/repositories/requestRepository');
  const { createRequestService } = require('../src/services/requestService');
  const service = createRequestService(repo);
  const app = require('../src/app').createApp({
    env: { ...env, NODE_ENV: 'test' },
    service: require('../src/services/authService').createAuthService(
      require('../src/repositories/authRepository'),
      env,
    ),
    requestService: service,
  });
  const client = request(app),
    tokens = {},
    actors = {},
    ids = [],
    divisionId = randomUUID(),
    transactionTypeId = randomUUID();
  const call = (role, method, path = '') =>
    client[method]('/api/v1/requests' + path).auth(tokens[role], {
      type: 'bearer',
    });
  let body;
  async function create(role = 'PEMOHON', submit = true) {
    let r = await call(role, 'post').send(body);
    assert.equal(r.status, 201);
    ids.push(r.body.data.id);
    if (submit) {
      r = await call(role, 'post', '/' + r.body.data.id + '/submit').send({
        revision: 0,
      });
      assert.equal(r.status, 200);
    }
    return r.body.data;
  }
  async function review(row, action, role = 'KEUANGAN', extra = {}) {
    const r = await call(role, 'post', '/' + row.id + '/review').send({
      revision: row.revision,
      action,
      note: 'Catatan ' + action,
      ...extra,
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return r.body.data;
  }
  try {
    await Division.create({
      id: divisionId,
      code: 'AP_' + divisionId.slice(0, 8),
      name: 'Bagian approval test',
    });
    await TransactionType.create({
      id: transactionTypeId,
      code: 'AP_' + transactionTypeId.slice(0, 8),
      divisionId,
      name: 'Jenis approval test',
      importanceScore: (await ImportanceLevel.findOne()).score,
    });
    body = {
      name: 'Approval test ' + divisionId,
      divisionId,
      transactionTypeId,
      amount: '125000.50',
      neededDate: '2026-12-01',
      activity: 'Kegiatan uji',
      impactRuleId: conditions.id('Dampak awal pemohon'),
      substituteRuleId: conditions.id('Pengganti awal pemohon'),
    };
    for (const role of ['ADMINISTRATOR', 'KEUANGAN', 'PEMOHON']) {
      const r = await client
        .post('/api/v1/auth/login')
        .set('Origin', env.origins[0])
        .send(fixtures.credentials(role));
      assert.equal(r.status, 200);
      tokens[role] = r.body.data.accessToken;
      actors[role] = r.body.data.user;
    }
    assert.equal(
      (
        await client
          .post('/api/v1/requests/' + randomUUID() + '/review')
          .send({})
      ).status,
      401,
    );
    const secondLogin = await client
      .post('/api/v1/auth/login')
      .set('Origin', env.origins[0])
      .send(secondApprover.credentials('ADMINISTRATOR'));
    tokens.OTHER_APPROVER = secondLogin.body.data.accessToken;
    let row = await create();
    for (const action of ['START_REVIEW', 'UPDATE_REVIEW', 'VERIFY', 'RETURN'])
      assert.equal(
        (
          await call('ADMINISTRATOR', 'post', '/' + row.id + '/review').send({
            action,
            revision: row.revision,
            note: 'Tidak berwenang',
          })
        ).status,
        403,
      );
    for (const action of ['APPROVE', 'REJECT'])
      assert.equal(
        (
          await call('KEUANGAN', 'post', '/' + row.id + '/review').send({
            action,
            revision: row.revision,
            note: 'Tidak berwenang',
          })
        ).status,
        403,
      );

    assert.equal(
      (
        await call('PEMOHON', 'post', '/' + row.id + '/review').send({
          action: 'START_REVIEW',
          revision: row.revision,
        })
      ).status,
      403,
    );
    assert.equal((await call('PEMOHON', 'get', '?view=approval')).status, 403);
    assert.equal(
      (await call('ADMINISTRATOR', 'get', '?view=approval&status=DRAFT'))
        .status,
      422,
    );
    for (const extra of [
      { action: 'WRONG' },
      { note: ' ' },
      { impact: '' },
      { amount: '1000' },
      { actorId: randomUUID() },
      { status: 'APPROVED' },
    ])
      assert.equal(
        (
          await call('ADMINISTRATOR', 'post', '/' + row.id + '/review').send({
            action: 'VERIFY',
            revision: row.revision,
            note: 'Uji validasi',
            ...extra,
          })
        ).status,
        422,
      );
    assert.equal(
      (
        await call('ADMINISTRATOR', 'post', '/' + row.id + '/review').send({
          action: 'APPROVE',
          revision: row.revision,
          note: 'Belum valid',
        })
      ).status,
      409,
    );
    let draft = await create('ADMINISTRATOR', false);
    assert.equal(
      (
        await call('KEUANGAN', 'post', '/' + draft.id + '/review').send({
          action: 'START_REVIEW',
          revision: 0,
        })
      ).status,
      409,
    );
    const queue = await call(
      'ADMINISTRATOR',
      'get',
      '?view=approval&search=' + encodeURIComponent(body.name),
    );
    assert.equal(queue.status, 200);
    assert.ok(queue.body.data.some((r) => r.id === row.id));
    assert.ok(!queue.body.data.some((r) => r.id === draft.id));
    row = await review(row, 'START_REVIEW');
    assert.equal(row.status, 'UNDER_REVIEW');
    row = await review(row, 'UPDATE_REVIEW', 'KEUANGAN', {
      impactRuleId: conditions.id('Dampak hasil pemeriksaan admin'),
      substituteRuleId: conditions.id('Pengganti hasil pemeriksaan admin'),
    });
    assert.equal(row.status, 'UNDER_REVIEW');
    let detail = (await call('PEMOHON', 'get', '/' + row.id)).body.data;
    assert.equal(detail.impact, 'Dampak hasil pemeriksaan admin');
    assert.equal(detail.amount, body.amount);
    let event = detail.history.at(-1);
    assert.equal(event.actorRole, 'KEUANGAN');
    assert.equal(event.snapshot.before.impact, 'Dampak awal pemohon');
    assert.equal(event.snapshot.impact, detail.impact);
    assert.equal(event.actorId, actors.KEUANGAN.id);
    assert.equal(event.passwordHash, undefined);
    row = await review(row, 'VERIFY', 'KEUANGAN');
    assert.equal(row.status, 'VERIFIED');
    assert.equal(
      (
        await call('ADMINISTRATOR', 'post', '/' + row.id + '/review').send({
          action: 'APPROVE',
          revision: row.revision,
          note: 'Uji fakta berubah',
          impactRuleId: conditions.id('Fakta belum diverifikasi'),
        })
      ).status,
      422,
    );
    row = await review(row, 'UPDATE_REVIEW', 'KEUANGAN', {
      impactRuleId: conditions.id('Revisi setelah valid'),
    });
    assert.equal(row.status, 'UNDER_REVIEW');
    row = await review(row, 'RETURN', 'KEUANGAN', {
      substituteRuleId: conditions.id('Mohon perjelas pengganti yang tersedia'),
    });
    assert.equal(row.status, 'RETURNED');
    assert.equal(
      (
        await call('PEMOHON', 'delete', '/' + row.id).send({
          revision: row.revision,
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await call('ADMINISTRATOR', 'put', '/' + row.id).send({
          ...body,
          revision: row.revision,
        })
      ).status,
      404,
    );
    let res = await call('PEMOHON', 'put', '/' + row.id).send({
      ...body,
      impactRuleId: conditions.id('Dampak diperbaiki pemohon'),
      revision: row.revision,
    });
    assert.equal(res.status, 200);
    row = res.body.data;
    assert.equal(row.status, 'RETURNED');
    res = await call('PEMOHON', 'post', '/' + row.id + '/submit').send({
      revision: row.revision,
    });
    assert.equal(res.status, 200);
    row = res.body.data;
    assert.equal(row.status, 'SUBMITTED');
    detail = (await call('PEMOHON', 'get', '/' + row.id)).body.data;
    assert.ok(detail.history.some((e) => e.action === 'CORRECT'));
    assert.equal(detail.history.at(-1).action, 'RESUBMIT');
    assert.equal(detail.history[0].snapshot.impact, 'Dampak awal pemohon');
    row = await review(row, 'START_REVIEW', 'KEUANGAN');
    row = await review(row, 'VERIFY', 'KEUANGAN', {
      impactRuleId: conditions.id('Dampak final valid'),
      substituteRuleId: conditions.id('Pengganti final valid'),
    });
    await assert.rejects(
      () =>
        service.review(
          row.id,
          { action: 'APPROVE', revision: row.revision, note: 'Peran berubah' },
          {
            ...actors.KEUANGAN,
            role: 'CUSTOM_APPROVER',
            approvalStage: 'APPROVER',
          },
        ),
      (e) => e.code === 'SELF_APPROVAL_PROTECTED',
    );
    const beforeCount = await RequestEvent.count({
      where: { requestId: row.id },
    });
    const failing = createRequestService({
      ...repo,
      recordEvent: async () => {
        throw new Error('Simulated audit failure');
      },
    });
    await assert.rejects(
      () =>
        failing.review(
          row.id,
          { action: 'APPROVE', revision: row.revision, note: 'Rollback test' },
          actors.ADMINISTRATOR,
        ),
      /Simulated audit failure/,
    );
    assert.equal((await Request.findByPk(row.id)).status, 'VERIFIED');
    assert.equal(
      await RequestEvent.count({ where: { requestId: row.id } }),
      beforeCount,
    );
    const decisions = await Promise.all([
      call('ADMINISTRATOR', 'post', '/' + row.id + '/review').send({
        action: 'APPROVE',
        revision: row.revision,
        note: 'Keputusan admin',
      }),
      call('OTHER_APPROVER', 'post', '/' + row.id + '/review').send({
        action: 'REJECT',
        revision: row.revision,
        note: 'Keputusan keuangan',
      }),
    ]);
    assert.deepEqual(decisions.map((r) => r.status).sort(), [200, 409]);
    detail = (await call('ADMINISTRATOR', 'get', '/' + row.id)).body.data;
    assert.ok(['APPROVED', 'REJECTED'].includes(detail.status));
    assert.equal(detail.history.length, beforeCount + 1);
    assert.equal(detail.history.at(-1).toStatus, detail.status);
    for (const action of [
      'START_REVIEW',
      'RETURN',
      'VERIFY',
      'APPROVE',
      'REJECT',
      'UPDATE_REVIEW',
    ]) {
      const actor = ['APPROVE', 'REJECT'].includes(action)
        ? 'ADMINISTRATOR'
        : 'KEUANGAN';
      assert.equal(
        (
          await call(actor, 'post', '/' + row.id + '/review').send({
            action,
            revision: detail.revision,
            note: 'Tindakan ulang',
          })
        ).status,
        409,
      );
    }
    row = await create('ADMINISTRATOR');
    row = await review(row, 'START_REVIEW', 'KEUANGAN');
    row = await review(row, 'VERIFY', 'KEUANGAN');
    row = await review(row, 'APPROVE', 'ADMINISTRATOR');
    assert.equal(row.status, 'APPROVED');
    row = await create();
    row = await review(row, 'START_REVIEW', 'KEUANGAN');
    row = await review(row, 'VERIFY', 'KEUANGAN');
    row = await review(row, 'REJECT', 'ADMINISTRATOR');
    assert.equal(row.status, 'REJECTED');
    res = await call(
      'KEUANGAN',
      'get',
      '?view=approval&status=APPROVED&pageSize=1&sort=amount&direction=ASC',
    );
    assert.equal(res.status, 200);
    assert.ok(res.body.data.length <= 1);
    assert.ok(res.body.data.every((r) => r.status === 'APPROVED'));
  } finally {
    await RequestEvent.destroy({ where: { requestId: ids } });
    await Request.destroy({ where: { id: ids } });
    await TransactionType.destroy({ where: { id: transactionTypeId } });
    await Division.destroy({ where: { id: divisionId } });
    await conditions.cleanup();
    await secondApprover.cleanup();
    await fixtures.cleanup();
    await db.close();
  }
});
