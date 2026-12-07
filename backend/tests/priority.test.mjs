import { it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const {
  rankCandidates,
  rangeRule,
  validateSettings,
} = require('../src/domain/priority');
const schemas = require('../src/validators/priority');
const weights = [
  { code: 'C1', name: 'Jenis', weight: 0.5 },
  { code: 'C3', name: 'Dampak', weight: 0.5 },
];
function candidate(id, day = '2026-12-01', score = 1) {
  const selected = {
    id: 'rule',
    criterionCode: 'C3',
    label: 'Kondisi',
    description: '',
    score,
    criterionRevision: 1,
  };
  return {
    request: {
      id,
      divisionId: 'd',
      revision: 1,
      name: id,
      amount: '9999999999999999.99',
      neededDate: day,
      submittedDate: '2026-11-29',
      submittedAt: '2026-11-29T00:00:00Z',
      transactionType: { divisionId: 'd', name: 'Jenis', importanceScore: 5 },
      impactSelection: selected,
    },
    verification: {
      actorId: 'checker',
      revision: 1,
      snapshot: { performedAs: 'CHECKER', impactSelection: { ...selected } },
    },
  };
}
it('pembanding manual dan seri kompetisi mempertahankan skor serta urutan deterministik', () => {
  const result = rankCandidates({
    candidates: [
      candidate('c', '2026-12-03', 1),
      candidate('b', '2026-12-02', 5),
      candidate('a', '2026-12-01', 5),
    ],
    weights,
    criteria: [],
    referenceDate: '2026-11-30',
    overduePolicy: 'EXCLUDE',
  });
  expect(result.ranked.map((r) => r.rank)).toEqual([1, 1, 3]);
  expect(result.ranked.map((r) => r.request.id)).toEqual(['a', 'b', 'c']);
  expect(result.ranked[2].score).toBeCloseTo(0.6, 12);
  expect(result.ranked[2].ratings.map((r) => r.contribution)).toEqual([
    0.5, 0.1,
  ]);
});
it('tidak memberi skor pada data tanpa Checker, revisi berbeda atau snapshot yang berubah', () => {
  for (const mutate of [
    (r) => (r.verification = null),
    (r) => (r.verification.revision = 0),
    (r) =>
      (r.request.impactSelection = { ...r.request.impactSelection, score: 5 }),
  ]) {
    const row = candidate('x');
    mutate(row);
    const result = rankCandidates({
      candidates: [row],
      weights,
      criteria: [],
      referenceDate: '2026-11-30',
      overduePolicy: 'EXCLUDE',
    });
    expect(result.ranked).toHaveLength(0);
    expect(result.excluded[0].score).toBeUndefined();
    expect(result.excluded[0].reasons.length).toBeGreaterThan(0);
  }
});
it('membedakan pengecualian tanggal lewat dan penyertaan eksplisit', () => {
  const args = {
    candidates: [candidate('x', '2026-11-29')],
    weights,
    criteria: [],
    referenceDate: '2026-11-30',
  };
  expect(
    rankCandidates({ ...args, overduePolicy: 'EXCLUDE' }).excluded,
  ).toHaveLength(1);
  expect(
    rankCandidates({ ...args, overduePolicy: 'CLAMP_ZERO' }).ranked,
  ).toHaveLength(1);
});
it('rentang nominal memakai batas bawah inklusif, atas eksklusif dan integer sen presisi', () => {
  const setting = {
    rules: [
      {
        label: 'A',
        score: 1,
        lowerBound: '0.00',
        upperBound: '9999999999999999.98',
        active: true,
      },
      {
        label: 'B',
        score: 5,
        lowerBound: '9999999999999999.98',
        upperBound: null,
        active: true,
      },
    ],
  };
  expect(rangeRule(setting, '9999999999999999.97').score).toBe(1);
  expect(rangeRule(setting, '9999999999999999.98').score).toBe(5);
  expect(() => validateSettings([{ code: 'C4' }], [])).toThrow();
});
it('kontrak tidak menerima bobot atau kandidat buatan client', () => {
  const body = {
    name: 'Batch',
    referenceDate: '2026-11-30',
    overduePolicy: 'EXCLUDE',
  };
  expect(schemas.create.parse(body).search).toBe('');
  for (const extra of [
    { weights: [] },
    { requestIds: [] },
    { referenceDate: '2026-02-30' },
    { neededFrom: '2026-12-02', neededTo: '2026-12-01' },
  ])
    expect(schemas.create.safeParse({ ...body, ...extra }).success).toBe(false);
});

it('rating waktu mengikuti dasar tanggal kebutuhan atau lama menunggu yang disepakati', () => {
  const row = candidate('x', '2026-12-07');
  const args = {
    candidates: [row],
    weights: [{ code: 'C2', name: 'Waktu', weight: 1 }],
    criteria: [
      {
        code: 'C2',
        timeBasis: 'NEED_DATE',
        rules: [
          {
            active: true,
            lowerBound: '0.00',
            upperBound: '8.00',
            label: 'Tinggi',
            score: 5,
          },
          {
            active: true,
            lowerBound: '8.00',
            upperBound: null,
            label: 'Rendah',
            score: 1,
          },
        ],
      },
    ],
    referenceDate: '2026-11-30',
    overduePolicy: 'CLAMP_ZERO',
  };
  expect(rankCandidates(args).ranked[0].ratings[0].value).toBe(7);
  row.request.neededDate = '2026-12-08';
  expect(rankCandidates(args).ranked[0].ratings[0].rating).toBe(1);
  args.criteria[0].timeBasis = 'WAITING_DAYS';
  row.request.submittedDate = '2026-11-20';
  expect(rankCandidates(args).ranked[0].ratings[0].value).toBe(10);
  row.request.submittedDate = null;
  expect(rankCandidates(args).ranked).toHaveLength(0);
});
it('urutan properti JSON tidak mengubah kesetaraan snapshot Checker', () => {
  const row = candidate('same');
  const selection = row.request.impactSelection;
  row.verification.snapshot.impactSelection = Object.fromEntries(
    Object.entries(selection).reverse(),
  );
  expect(
    rankCandidates({
      candidates: [row],
      weights,
      criteria: [],
      referenceDate: '2026-11-30',
      overduePolicy: 'EXCLUDE',
    }).ranked,
  ).toHaveLength(1);
});
