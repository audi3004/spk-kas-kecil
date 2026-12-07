import { it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const {
  calendar,
  addMoney,
  statusSummary,
} = require('../src/domain/dashboard');
it('kalender menggunakan pergantian hari/bulan Jakarta tanpa tabel timezone database', () => {
  expect(calendar(new Date('2026-11-30T16:59:59Z')).today).toBe('2026-11-30');
  const result = calendar(new Date('2026-11-30T17:00:00Z'));
  expect(result.today).toBe('2026-12-01');
  expect(result.months).toEqual([
    '2026-07',
    '2026-08',
    '2026-09',
    '2026-10',
    '2026-11',
    '2026-12',
  ]);
  expect(result.trendStart.toISOString()).toBe('2026-06-30T17:00:00.000Z');
  expect(result.trendEnd.toISOString()).toBe('2026-12-31T17:00:00.000Z');
});
it('menjumlahkan nominal di atas presisi Number tanpa pembulatan', () => {
  expect(addMoney(['9999999999999999.99', '0.01'])).toBe(
    '10000000000000000.00',
  );
  expect(addMoney([])).toBe('0.00');
  expect(addMoney(['100.1', '0.01'])).toBe('100.11');
});
it('status yang kosong tetap nol dan tidak berubah menjadi data contoh', () => {
  const rows = statusSummary([
    { status: 'APPROVED', count: '2', amount: '10.50' },
  ]);
  expect(rows).toHaveLength(7);
  expect(rows.find((r) => r.status === 'SUBMITTED')).toEqual({
    status: 'SUBMITTED',
    count: 0,
    amount: '0.00',
  });
  expect(rows.find((r) => r.status === 'APPROVED')).toEqual({
    status: 'APPROVED',
    count: 2,
    amount: '10.50',
  });
});
