const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
test('MariaDB HTTP: pilihan aktif C3/C5, snapshot rating, master berubah dan kompatibilitas data lama', async () => {
  const env = require('../src/config/env');
  const {
    db,
    Request,
    RequestEvent,
    RatingRule,
    Division,
    TransactionType,
    ImportanceLevel,
  } = require('../src/models');
  const fixtures =
    await require('./helpers/authFixtures.cjs').createAuthFixtures();
  const choices =
    await require('./helpers/conditionFixtures.cjs').createConditionFixtures(
      ['Dampak kategori A', 'Dampak kategori B'],
      ['Pengganti kategori A', 'Pengganti kategori B'],
    );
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
    divisionId = randomUUID(),
    transactionTypeId = randomUUID();
  const call = (role, method, path = '') =>
    client[method]('/api/v1/requests' + path).auth(tokens[role], {
      type: 'bearer',
    });
  try {
    await Division.create({
      id: divisionId,
      code: 'CC_' + divisionId.slice(0, 8),
      name: 'Test condition choices',
    });
    await TransactionType.create({
      id: transactionTypeId,
      code: 'CC_' + transactionTypeId.slice(0, 8),
      divisionId,
      name: 'Test condition transaction',
      importanceScore: (await ImportanceLevel.findOne()).score,
    });
    for (const role of ['ADMINISTRATOR', 'KEUANGAN', 'PEMOHON']) {
      const res = await client
        .post('/api/v1/auth/login')
        .set('Origin', env.origins[0])
        .send(fixtures.credentials(role));
      assert.equal(res.status, 200);
      tokens[role] = res.body.data.accessToken;
    }
    const options = (await call('PEMOHON', 'get', '/options')).body.data;
    assert.ok(options.impacts.some((x) => x.id === choices.impactRuleId));
    assert.equal(
      options.impacts.find((x) => x.id === choices.impactRuleId).score,
      undefined,
    );
    const body = {
      name: 'Kategori master test',
      activity: 'Uji kategori',
      divisionId,
      transactionTypeId,
      amount: '1000.01',
      neededDate: '2026-12-01',
      impactRuleId: choices.impactRuleId,
      substituteRuleId: choices.substituteRuleId,
    };
    for (const invalid of [
      { impactRuleId: choices.substituteRuleId },
      { substituteRuleId: choices.impactRuleId },
      { impactRuleId: randomUUID() },
    ])
      assert.equal(
        (await call('PEMOHON', 'post').send({ ...body, ...invalid })).status,
        422,
      );
    for (const injected of [
      { impact: 'Teks bebas' },
      { impactSelection: { score: 5 } },
      { substituteSelection: { score: 5 } },
      { score: 5 },
    ])
      assert.equal(
        (await call('PEMOHON', 'post').send({ ...body, ...injected })).status,
        422,
      );
    let res = await call('PEMOHON', 'post').send(body);
    assert.equal(res.status, 201);
    let row = res.body.data;
    ids.push(row.id);
    assert.equal(row.impact, 'Dampak kategori A');
    assert.equal(row.impactSelection.score, 1);
    assert.equal(row.substituteSelection.criterionCode, 'C5');
    await RatingRule.update(
      { active: false },
      { where: { id: choices.impactRuleId } },
    );
    assert.ok(
      !(await call('PEMOHON', 'get', '/options')).body.data.impacts.some(
        (x) => x.id === choices.impactRuleId,
      ),
    );
    assert.equal((await call('PEMOHON', 'post').send(body)).status, 422);
    assert.equal(
      (
        await call('PEMOHON', 'post', '/' + row.id + '/submit').send({
          revision: row.revision,
        })
      ).status,
      422,
    );
    assert.equal(
      (await call('PEMOHON', 'get', '/' + row.id)).body.data.impactSelection
        .score,
      1,
    );
    await RatingRule.update(
      { active: true, score: 5, label: 'Dampak nama baru' },
      { where: { id: choices.impactRuleId } },
    );
    assert.equal(
      (await call('PEMOHON', 'get', '/' + row.id)).body.data.impactSelection
        .label,
      'Dampak kategori A',
    );
    row = (
      await call('PEMOHON', 'post', '/' + row.id + '/submit').send({
        revision: row.revision,
      })
    ).body.data;
    assert.equal(row.status, 'SUBMITTED');
    assert.equal(row.impactSelection.score, 5);
    assert.equal(row.impact, 'Dampak nama baru');
    async function review(action, extra = {}) {
      res = await call(
        ['APPROVE', 'REJECT'].includes(action) ? 'ADMINISTRATOR' : 'KEUANGAN',
        'post',
        '/' + row.id + '/review',
      ).send({
        action,
        revision: row.revision,
        note: 'Uji kategori',
        ...extra,
      });
      assert.equal(res.status, 200, JSON.stringify(res.body));
      row = res.body.data;
    }
    await review('START_REVIEW');
    await review('VERIFY', {
      impactRuleId: choices.id('Dampak kategori B'),
      substituteRuleId: choices.id('Pengganti kategori B'),
    });
    assert.equal(row.impactSelection.score, 3);
    await RatingRule.update(
      { score: 1, label: 'Master berubah setelah valid', active: false },
      { where: { id: choices.id('Dampak kategori B') } },
    );
    await review('APPROVE');
    assert.equal(row.status, 'APPROVED');
    assert.equal(row.impactSelection.score, 3);
    assert.equal(row.impactSelection.label, 'Dampak kategori B');
    const detail = (await call('PEMOHON', 'get', '/' + row.id)).body.data;
    assert.equal(detail.history[0].snapshot.impactSelection.score, 5);
    assert.equal(detail.history.at(-1).snapshot.impactSelection.score, 3);
    const id = randomUUID();
    ids.push(id);
    const login = await call('PEMOHON', 'get', '/options');
    assert.equal(login.status, 200);
    const owner = (await Request.findByPk(row.id)).userId;
    await Request.create({
      id,
      userId: owner,
      name: 'Data lama',
      activity: body.activity,
      divisionId,
      transactionTypeId,
      amount: body.amount,
      neededDate: body.neededDate,
      impact: 'Dampak teks lama tetap dipertahankan',
      substitute: 'Pengganti teks lama tetap dipertahankan',
      status: 'SUBMITTED',
      revision: 0,
    });
    row = (await call('ADMINISTRATOR', 'get', '/' + id)).body.data;
    assert.equal(row.impact, 'Dampak teks lama tetap dipertahankan');
    assert.equal(row.impactSelection, null);
    await review('START_REVIEW');
    assert.equal(
      (
        await call('KEUANGAN', 'post', '/' + id + '/review').send({
          action: 'VERIFY',
          revision: row.revision,
          note: 'Belum pilih',
        })
      ).status,
      422,
    );
    await review('VERIFY', {
      impactRuleId: choices.impactRuleId,
      substituteRuleId: choices.substituteRuleId,
    });
    assert.equal(row.impactSelection.score, 5);
    const oldDetail = (await call('ADMINISTRATOR', 'get', '/' + id)).body.data;
    assert.equal(
      oldDetail.history.at(-1).snapshot.before.impact,
      'Dampak teks lama tetap dipertahankan',
    );
    await RatingRule.destroy({ where: { id: choices.impactRuleId } });
    assert.equal(
      (await call('ADMINISTRATOR', 'get', '/' + id)).body.data.impactSelection
        .score,
      5,
    );
  } finally {
    await RequestEvent.destroy({ where: { requestId: ids } });
    await Request.destroy({ where: { id: ids } });
    await TransactionType.destroy({ where: { id: transactionTypeId } });
    await Division.destroy({ where: { id: divisionId } });
    await choices.cleanup();
    await fixtures.cleanup();
    await db.close();
  }
});
