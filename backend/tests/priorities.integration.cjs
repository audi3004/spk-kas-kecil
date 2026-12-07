const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');
test('MariaDB HTTP: prioritas valid Checker, filter, pembanding manual, riwayat immutable dan konfigurasi', async () => {
  const env = require('../src/config/env');
  const models = require('../src/models');
  const {
    db,
    WeightModel,
    WeightModelState,
    RatingRule,
    Request,
    RequestEvent,
    Division,
    TransactionType,
    ImportanceLevel,
  } = models;
  const fixtures =
    await require('./helpers/authFixtures.cjs').createAuthFixtures();
  const outer = await db.transaction();
  const repo = require('../src/repositories/priorityRepository');
  const {
    CRITERIA,
    METHOD,
    questions,
    calculate,
  } = require('../src/domain/fuzzyAhp');
  const isolated = {
    ...repo,
    transaction: (fn) => fn(outer),
    get: (id) => repo.get(id, outer),
    list: (q) => repo.list(q, outer),
  };
  const app = require('../src/app').createApp({
    env: { ...env, NODE_ENV: 'test' },
    service: require('../src/services/authService').createAuthService(
      require('../src/repositories/authRepository'),
      env,
    ),
    priorityService:
      require('../src/services/priorityService').createPriorityService(
        isolated,
        () => new Date('2026-11-30T10:00:00Z'),
      ),
  });
  const client = request(app),
    tokens = {},
    actors = {},
    divisionId = randomUUID(),
    typeId = randomUUID(),
    modelId = randomUUID(),
    prefix = 'Priority ' + randomUUID().slice(0, 8),
    ids = [];
  const call = (role, method, path = '') =>
    client[method]('/api/v1/priorities' + path).auth(tokens[role], {
      type: 'bearer',
    });
  const base = {
    name: prefix + ' EXCLUDE',
    referenceDate: '2026-11-30',
    overduePolicy: 'EXCLUDE',
    divisionId,
  };
  try {
    for (const role of ['ADMINISTRATOR', 'KEUANGAN', 'PEMOHON']) {
      const r = await client
        .post('/api/v1/auth/login')
        .set('Origin', env.origins[0])
        .send(fixtures.credentials(role));
      assert.equal(r.status, 200);
      tokens[role] = r.body.data.accessToken;
      actors[role] = r.body.data.user;
    }
    assert.equal((await client.get('/api/v1/priorities/options')).status, 401);
    for (const [method, path] of [
      ['get', '/options'],
      ['get', '/batches'],
      ['post', '/batches'],
      ['get', '/batches/' + randomUUID()],
    ])
      assert.equal((await call('PEMOHON', method, path)).status, 403);
    await WeightModelState.update(
      { activeModelId: null },
      { where: { id: 1 }, transaction: outer },
    );
    let res = await call('KEUANGAN', 'get', '/options');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.canCalculate, false);
    assert.equal(
      (await call('KEUANGAN', 'post', '/batches').send(base)).status,
      409,
    );
    const answers = questions(CRITERIA.map((c) => c.code)).map((pair) => ({
      ...pair,
      preferred: 'EQUAL',
      intensity: 1,
    }));
    const result = calculate(
      CRITERIA.map((c) => c.code),
      answers,
    );
    const version =
      Number((await WeightModel.max('version', { transaction: outer })) || 0) +
      1;
    await WeightModel.create(
      {
        id: modelId,
        version,
        name: 'Private test model',
        status: 'ACTIVE',
        revision: 0,
        methodVersion: METHOD.id,
        criteria: CRITERIA,
        answers,
        result,
        createdBy: actors.ADMINISTRATOR.id,
        updatedBy: actors.ADMINISTRATOR.id,
      },
      { transaction: outer },
    );
    await WeightModelState.update(
      { activeModelId: modelId },
      { where: { id: 1 }, transaction: outer },
    );
    await RatingRule.destroy({
      where: { criterionCode: ['C2', 'C4'] },
      transaction: outer,
    });
    for (const [criterionCode, rules] of [
      [
        'C2',
        [
          [0, 8, 5],
          [8, null, 1],
        ],
      ],
      [
        'C4',
        [
          [0, 500000, 1],
          [500000, null, 5],
        ],
      ],
    ])
      for (const [position, [lower, upper, score]] of rules.entries())
        await RatingRule.create(
          {
            id: randomUUID(),
            criterionCode,
            label: 'Test ' + criterionCode + ' ' + position,
            description: 'Fixture',
            score,
            active: true,
            lowerBound: String(lower),
            upperBound: upper === null ? null : String(upper),
            position,
          },
          { transaction: outer },
        );
    await models.RatingCriterion.update(
      { timeBasis: 'NEED_DATE' },
      { where: { code: 'C2' }, transaction: outer },
    );
    await Division.create(
      {
        id: divisionId,
        code: 'PRI_' + divisionId.slice(0, 8),
        name: 'Private test division',
      },
      { transaction: outer },
    );
    await TransactionType.create(
      {
        id: typeId,
        code: 'PRI_' + typeId.slice(0, 8),
        divisionId,
        name: 'Private test type',
        importanceScore: (
          await ImportanceLevel.findOne({
            where: { score: 5 },
            transaction: outer,
          })
        ).score,
      },
      { transaction: outer },
    );
    async function candidate(
      name,
      amount,
      neededDate,
      conditionScore = 5,
      verified = true,
      status = 'VERIFIED',
    ) {
      const id = randomUUID();
      ids.push(id);
      const impactSelection = {
          id: randomUUID(),
          criterionCode: 'C3',
          label: 'Dampak ' + conditionScore,
          description: 'Fixture',
          score: conditionScore,
          criterionRevision: 0,
        },
        substituteSelection = {
          id: randomUUID(),
          criterionCode: 'C5',
          label: 'Pengganti ' + conditionScore,
          description: 'Fixture',
          score: conditionScore,
          criterionRevision: 0,
        };
      await Request.create(
        {
          id,
          userId: actors.PEMOHON.id,
          divisionId,
          transactionTypeId: typeId,
          name,
          activity: 'Fixture',
          amount,
          neededDate,
          impact: impactSelection.label,
          substitute: substituteSelection.label,
          impactRuleId: impactSelection.id,
          substituteRuleId: substituteSelection.id,
          impactSelection,
          substituteSelection,
          status,
          revision: 1,
          submittedAt: new Date('2026-11-29T00:00:00Z'),
        },
        { transaction: outer },
      );
      if (verified)
        await RequestEvent.create(
          {
            id: randomUUID(),
            requestId: id,
            actorId: actors.KEUANGAN.id,
            actorName: actors.KEUANGAN.name,
            actorRole: 'KEUANGAN',
            action: 'VERIFY',
            fromStatus: 'UNDER_REVIEW',
            toStatus: 'VERIFIED',
            revision: 1,
            note: 'Fixture verified',
            snapshot: {
              performedAs: 'CHECKER',
              impactSelection,
              substituteSelection,
            },
            createdAt: new Date('2026-11-29T01:00:00Z'),
          },
          { transaction: outer },
        );
      return id;
    }
    const a = await candidate('A', '100000.00', '2026-12-02'),
      tie = await candidate('Tie', '200000.00', '2026-12-01'),
      b = await candidate('B', '600000.00', '2026-12-30', 1);
    await candidate('Overdue', '100000.00', '2026-11-29');
    await candidate('No Checker', '100000.00', '2026-12-02', 5, false);
    await candidate('Approved', '100000.00', '2026-12-02', 5, true, 'APPROVED');
    res = await call('KEUANGAN', 'get', '/options');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.canCalculate, true);
    assert.equal(res.body.data.activeModel.version, version);
    assert.ok(res.body.data.divisions.some((d) => d.id === divisionId));
    for (const extra of [
      { weights: [] },
      { requestIds: [a] },
      { score: 1 },
      { referenceDate: '2026-02-30' },
    ])
      assert.equal(
        (await call('KEUANGAN', 'post', '/batches').send({ ...base, ...extra }))
          .status,
        422,
      );
    res = await call('KEUANGAN', 'post', '/batches').send(base);
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const batch = res.body.data;
    assert.equal(batch.candidateCount, 5);
    assert.equal(batch.rankedCount, 3);
    assert.equal(batch.excludedCount, 2);
    assert.equal(batch.totalAmount, '900000.00');
    assert.deepEqual(
      batch.snapshot.ranked.map((r) => r.rank),
      [1, 1, 3],
    );
    assert.deepEqual(
      batch.snapshot.ranked.map((r) => r.request.id),
      [tie, a, b],
    );
    assert.ok(Math.abs(batch.snapshot.ranked[0].score - 0.84) < 1e-12);
    assert.ok(Math.abs(batch.snapshot.ranked[2].score - 0.52) < 1e-12);
    assert.equal(batch.snapshot.ranked[0].ratings.length, 5);
    assert.equal(batch.snapshot.excluded[0].score, undefined);
    assert.ok(
      batch.snapshot.excluded.some((r) =>
        r.reasons.some((reason) => reason.includes('Checker')),
      ),
    );
    res = await call('ADMINISTRATOR', 'post', '/batches').send({
      ...base,
      name: prefix + ' CLAMP',
      overduePolicy: 'CLAMP_ZERO',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.rankedCount, 4);
    assert.equal(res.body.data.excludedCount, 1);
    res = await call('KEUANGAN', 'post', '/batches').send({
      ...base,
      name: prefix + ' SEARCH',
      search: 'A',
      neededFrom: '2026-12-02',
      neededTo: '2026-12-02',
    });
    assert.equal(res.status, 201);
    assert.ok(
      res.body.data.snapshot.ranked.every(
        (r) => r.request.neededDate === '2026-12-02',
      ),
    );
    assert.equal(
      (
        await call('KEUANGAN', 'post', '/batches').send({
          ...base,
          divisionId: randomUUID(),
        })
      ).status,
      422,
    );
    assert.equal(
      (await Request.findByPk(a, { transaction: outer })).status,
      'VERIFIED',
    );
    assert.equal(
      (await call('KEUANGAN', 'get', '/batches/' + batch.id)).status,
      200,
    );
    res = await call(
      'KEUANGAN',
      'get',
      '/batches?search=' + encodeURIComponent(prefix + ' EXCLUDE'),
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.total, 1);
    assert.equal(res.body.data[0].snapshot, undefined);
    assert.equal(
      (await call('KEUANGAN', 'delete', '/batches/' + batch.id)).status,
      404,
    );
    await Request.update(
      { amount: '1.00', status: 'APPROVED' },
      { where: { id: a }, transaction: outer },
    );
    await TransactionType.update(
      { importanceScore: 1 },
      { where: { id: typeId }, transaction: outer },
    );
    await RatingRule.update(
      { score: 2 },
      { where: { criterionCode: 'C4' }, transaction: outer },
    );
    await WeightModelState.update(
      { activeModelId: null },
      { where: { id: 1 }, transaction: outer },
    );
    const historical = (
      await call('ADMINISTRATOR', 'get', '/batches/' + batch.id)
    ).body.data;
    assert.equal(historical.totalAmount, '900000.00');
    assert.equal(
      historical.snapshot.ranked.find((r) => r.request.id === a).request.amount,
      '100000.00',
    );
    assert.ok(Math.abs(historical.snapshot.ranked[0].score - 0.84) < 1e-12);
    assert.equal(historical.snapshot.model.version, version);
    assert.equal(
      (await call('KEUANGAN', 'post', '/batches').send(base)).status,
      409,
    );
    await WeightModelState.update(
      { activeModelId: modelId },
      { where: { id: 1 }, transaction: outer },
    );
    await RatingRule.update(
      { active: false },
      { where: { criterionCode: 'C2' }, transaction: outer },
    );
    assert.equal(
      (await call('KEUANGAN', 'get', '/options')).body.data.canCalculate,
      false,
    );
    assert.equal(
      (await call('KEUANGAN', 'post', '/batches').send(base)).status,
      409,
    );
  } finally {
    await outer.rollback();
    await fixtures.cleanup();
    await db.close();
  }
});
