import { it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const {
  questions,
  calculate,
  validateAnswers,
} = require('../src/domain/fuzzyAhp');
const schemas = require('../src/validators/weightModel');
const codes = ['C1', 'C2', 'C3', 'C4', 'C5'];
const equal = (keys) =>
  questions(keys).map((pair) => ({
    ...pair,
    preferred: 'EQUAL',
    intensity: 1,
  }));
it('lima kriteria membentuk 10 pasangan dan sama penting menghasilkan 0.2 tiap bobot', () => {
  const result = calculate(codes, equal(codes));
  expect(questions(codes)).toHaveLength(10);
  expect(result.consistency.cr).toBeCloseTo(0, 12);
  for (const weight of result.weights)
    expect(weight.weight).toBeCloseTo(0.2, 12);
  expect(result.total).toBeCloseTo(1, 12);
  expect(result.consistency.consistent).toBe(true);
});
it('contoh manual dua kriteria: nilai 3, geometric mean Buckley dan centroid', () => {
  const result = calculate(
    ['C1', 'C2'],
    [{ left: 'C1', right: 'C2', preferred: 'LEFT', intensity: 3 }],
  );
  expect(result.geometricMeans[0][0]).toBeCloseTo(1, 12);
  expect(result.weights[0].fuzzy[0]).toBeCloseTo(0.3090169943749474, 12);
  expect(result.weights[0].fuzzy[1]).toBeCloseTo(0.75, 12);
  expect(result.weights[0].fuzzy[2]).toBeCloseTo(1.5450849718747373, 12);
  expect(result.weights[0].centroid).toBeCloseTo(0.8680339887498949, 12);
  expect(result.weights[0].weight).toBeCloseTo(0.7070059441936298, 12);
  expect(result.weights[1].weight).toBeCloseTo(0.29299405580637017, 12);
  expect(result.consistency.cr).toBe(0);
});
it('perbandingan balik crisp dan TFN resiprokal; arah RIGHT membalik prioritas', () => {
  const result = calculate(
    ['C1', 'C2'],
    [{ left: 'C1', right: 'C2', preferred: 'RIGHT', intensity: 3 }],
  );
  expect(result.crispMatrix[0][1]).toBeCloseTo(1 / 3, 12);
  expect(result.fuzzyMatrix[0][1]).toEqual([1 / 5, 1 / 3, 1]);
  expect(result.weights[1].weight).toBeCloseTo(0.7070059441936298, 12);
  for (let k = 0; k < 3; k++)
    expect(
      result.fuzzyMatrix[0][1][k] * result.fuzzyMatrix[1][0][2 - k],
    ).toBeCloseTo(1, 12);
});
it('matriks konsisten 9:3:1 mempunyai lambda 3 dan eigenvector yang sesuai', () => {
  const result = calculate(
    ['C1', 'C2', 'C3'],
    [
      { left: 'C1', right: 'C2', preferred: 'LEFT', intensity: 3 },
      { left: 'C1', right: 'C3', preferred: 'LEFT', intensity: 9 },
      { left: 'C2', right: 'C3', preferred: 'LEFT', intensity: 3 },
    ],
  );
  expect(result.consistency.lambdaMax).toBeCloseTo(3, 10);
  expect(result.consistency.cr).toBeCloseTo(0, 10);
  [9 / 13, 3 / 13, 1 / 13].forEach((v, i) =>
    expect(result.consistency.eigenvector[i]).toBeCloseTo(v, 10),
  );
  expect(result.weights[0].weight).toBeGreaterThan(result.weights[1].weight);
});
it('siklus ekstrem tidak konsisten dan tidak layak aktivasi', () => {
  const result = calculate(
    ['C1', 'C2', 'C3'],
    [
      { left: 'C1', right: 'C2', preferred: 'LEFT', intensity: 9 },
      { left: 'C1', right: 'C3', preferred: 'RIGHT', intensity: 9 },
      { left: 'C2', right: 'C3', preferred: 'LEFT', intensity: 9 },
    ],
  );
  expect(result.consistency.cr).toBeGreaterThan(0.1);
  expect(result.consistency.consistent).toBe(false);
  expect(result.total).toBeCloseTo(1, 12);
});
it('jawaban parsial boleh disimpan tetapi tidak dihitung', () => {
  expect(() => validateAnswers(codes, [])).not.toThrow();
  expect(() => calculate(codes, [])).toThrow(/Lengkapi/);
});
it.each([
  ['kriteria ganda', () => calculate(['C1', 'C1'], [])],
  ['satu kriteria', () => calculate(['C1'], [])],
  ['kriteria asing', () => calculate(['C1', 'C9'], [])],
  [
    'pasangan balik input',
    () =>
      calculate(
        ['C1', 'C2'],
        [{ left: 'C2', right: 'C1', preferred: 'LEFT', intensity: 3 }],
      ),
  ],
  [
    'jawaban ganda',
    () =>
      calculate(['C1', 'C2'], [...equal(['C1', 'C2']), ...equal(['C1', 'C2'])]),
  ],
  [
    'intensitas asing',
    () =>
      calculate(
        ['C1', 'C2'],
        [{ left: 'C1', right: 'C2', preferred: 'LEFT', intensity: 10 }],
      ),
  ],
  [
    'sama penting bukan 1',
    () =>
      calculate(
        ['C1', 'C2'],
        [{ left: 'C1', right: 'C2', preferred: 'EQUAL', intensity: 3 }],
      ),
  ],
  [
    'kriteria tidak disertakan',
    () =>
      calculate(
        ['C1', 'C2'],
        [{ left: 'C1', right: 'C3', preferred: 'LEFT', intensity: 3 }],
      ),
  ],
])('menolak %s', (_, fn) => expect(fn).toThrow());
it('urutan pilihan kriteria tidak mengubah hasil dan semua output finite', () => {
  const a = calculate(codes, equal(codes)),
    b = calculate(codes.slice().reverse(), equal(codes));
  expect(a).toEqual(b);
  const walk = (value) => {
    if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true);
    else if (value && typeof value === 'object')
      Object.values(value).forEach(walk);
  };
  walk(a);
});
it('tidak menerima bobot/status/hasil hitung dari body request', () => {
  expect(schemas.create.safeParse({ name: 'Test', weight: 0.5 }).success).toBe(
    false,
  );
  expect(
    schemas.save.safeParse({
      name: 'Test',
      criteriaCodes: codes,
      answers: [],
      revision: 0,
      result: { weights: [] },
    }).success,
  ).toBe(false);
});

it('contoh awal memakai lima kriteria brief, 10 jawaban dan CR konsisten tanpa bobot manual', () => {
  const {
    DEFAULT_PRESET,
    defaultAnswers,
  } = require('../src/domain/defaultWeightModel');
  expect(DEFAULT_PRESET.criteriaCodes).toEqual(['C1', 'C2', 'C3', 'C4', 'C5']);
  expect(DEFAULT_PRESET.answers).toHaveLength(10);
  const result = calculate(
    DEFAULT_PRESET.criteriaCodes,
    DEFAULT_PRESET.answers,
  );
  expect(result.consistency.consistent).toBe(true);
  expect(result.consistency.cr).toBeCloseTo(0, 10);
  const weights = Object.fromEntries(
    result.weights.map((c) => [c.code, c.weight]),
  );
  expect(weights.C2).toBeCloseTo(weights.C3, 12);
  expect(weights.C1).toBeCloseTo(weights.C5, 12);
  expect(weights.C2).toBeGreaterThan(weights.C1);
  expect(weights.C1).toBeGreaterThan(weights.C4);
  expect(() =>
    calculate(['C1', 'C4'], defaultAnswers(['C1', 'C4'])),
  ).not.toThrow();
});

it('semua skala TFN mengikuti tabel proyek v2 tanpa membatasi upper ke 9', () => {
  const expected = [
    [1, 1, 1],
    [1, 2, 4],
    [1, 3, 5],
    [2, 4, 6],
    [3, 5, 7],
    [4, 6, 8],
    [5, 7, 9],
    [6, 8, 10],
    [7, 9, 11],
  ];
  for (let intensity = 1; intensity <= 9; intensity++) {
    const result = calculate(
      ['C1', 'C2'],
      [
        {
          left: 'C1',
          right: 'C2',
          preferred: intensity === 1 ? 'EQUAL' : 'LEFT',
          intensity,
        },
      ],
    );
    expect(result.method.id).toBe('buckley-tfn-centroid-v2');
    expect(result.fuzzyMatrix[0][1]).toEqual(expected[intensity - 1]);
    expect(result.fuzzyMatrix[1][0]).toEqual(
      expected[intensity - 1]
        .slice()
        .reverse()
        .map((v) => 1 / v),
    );
    expect(result.crispMatrix[0][1]).toBe(intensity);
    expect(result.total).toBeCloseTo(1, 12);
  }
});
