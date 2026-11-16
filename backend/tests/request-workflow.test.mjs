import { it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { reviewTransition, statuses } = require('../src/domain/requestWorkflow');
const { review } = require('../src/validators/request');
it('menjaga verifikasi sebelum persetujuan dan membuka ulang verifikasi setelah fakta diubah', () => {
  expect(reviewTransition('SUBMITTED', 'START_REVIEW', false)).toBe(
    'UNDER_REVIEW',
  );
  expect(() => reviewTransition('SUBMITTED', 'APPROVE', false)).toThrow();
  expect(reviewTransition('UNDER_REVIEW', 'VERIFY', true)).toBe('VERIFIED');
  expect(() => reviewTransition('VERIFIED', 'APPROVE', true)).toThrow();
  expect(reviewTransition('VERIFIED', 'UPDATE_REVIEW', true)).toBe(
    'UNDER_REVIEW',
  );
  expect(reviewTransition('VERIFIED', 'APPROVE', false)).toBe('APPROVED');
});
it('mengunci status akhir dan menolak perubahan tanpa fakta baru', () => {
  for (const status of ['APPROVED', 'REJECTED'])
    for (const action of [
      'START_REVIEW',
      'UPDATE_REVIEW',
      'RETURN',
      'VERIFY',
      'APPROVE',
      'REJECT',
    ])
      expect(() => reviewTransition(status, action, true)).toThrow();
  expect(() =>
    reviewTransition('UNDER_REVIEW', 'UPDATE_REVIEW', false),
  ).toThrow();
  expect(statuses).toContain('RETURNED');
});
it('memerlukan alasan dan hanya menerima field fakta pemeriksaan', () => {
  expect(review.parse({ action: 'START_REVIEW', revision: 1 }).note).toBe('');
  for (const action of [
    'RETURN',
    'VERIFY',
    'APPROVE',
    'REJECT',
    'UPDATE_REVIEW',
  ]) {
    expect(review.safeParse({ action, revision: 1, note: ' ' }).success).toBe(
      false,
    );
    expect(
      review.safeParse({
        action,
        revision: 1,
        note: 'Alasan',
        impact: 'Dampak',
        substitute: 'Pengganti',
      }).success,
    ).toBe(true);
  }
  expect(
    review.safeParse({
      action: 'APPROVE',
      revision: 1,
      note: 'Alasan',
      amount: '1000',
    }).success,
  ).toBe(false);
});
