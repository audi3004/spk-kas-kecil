import { it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { body } = require('../src/validators/ratingCriterion');
const { normalizeDecimal } = require('../src/domain/ratingConfig');
const row = (label, lowerBound, upperBound, score = 3) => ({
  label,
  lowerBound,
  upperBound,
  score,
});
it('konfigurasi kosong tidak menetapkan rating atau dasar waktu', () => {
  for (const code of ['C2', 'C3', 'C4', 'C5'])
    expect(body(code).parse({ revision: 0, rules: [] })).toMatchObject({
      rules: [],
      timeBasis: null,
    });
});
it('rentang rupiah presisi dan batas bersambung diterima tanpa float', () => {
  const rules = [
    row('A', '0', '9999999999999999.98'),
    row('B', '9999999999999999.98', null, 5),
  ];
  expect(body('C4').safeParse({ revision: 0, rules }).success).toBe(true);
  expect(normalizeDecimal('9999999999999999.9')).toBe('9999999999999999.90');
});
it.each([
  [row('A', '1', null)],
  [row('A', '0', '10'), row('B', '11', null)],
  [row('A', '0', '10'), row('B', '9', null)],
  [row('A', '0', null), row('B', '10', null)],
  [row('A', '0', '10')],
  [row('A', '0', '0'), row('B', '0', null)],
  [row('A', '-1', null)],
  [row('A', '0', '1.001'), row('B', '1.001', null)],
  [row('A', '0', null, 6)],
])('menolak rentang tidak valid: %j', (...rules) => {
  expect(body('C4').safeParse({ revision: 0, rules }).success).toBe(false);
});
it('hari harus bulat dan dasar waktu dipilih secara eksplisit', () => {
  const rules = [row('A', '0', '8', 5), row('B', '8', null, 1)];
  expect(body('C2').safeParse({ revision: 0, rules }).success).toBe(false);
  expect(
    body('C2').safeParse({ revision: 0, timeBasis: 'NEED_DATE', rules })
      .success,
  ).toBe(true);
  expect(
    body('C2').safeParse({
      revision: 0,
      timeBasis: 'WAITING_DAYS',
      rules: [row('A', '0.5', null)],
    }).success,
  ).toBe(false);
});
it('kondisi tidak memakai rentang dan nama harus unik', () => {
  expect(
    body('C3').safeParse({
      revision: 0,
      rules: [row('Tinggi', null, null, 5), row('tinggi', null, null, 3)],
    }).success,
  ).toBe(false);
  expect(
    body('C5').safeParse({
      revision: 0,
      rules: [row('Ada', null, null, 1), row('Tidak ada', null, null, 5)],
    }).success,
  ).toBe(true);
  expect(
    body('C3').safeParse({ revision: 0, rules: [row('Kondisi', '0', null)] })
      .success,
  ).toBe(false);
});
it('field bobot/aktif tidak dapat disisipkan ke konfigurasi rating', () => {
  expect(
    body('C4').safeParse({ revision: 0, rules: [], weight: 0.5 }).success,
  ).toBe(false);
});
