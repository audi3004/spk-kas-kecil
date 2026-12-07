import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url),
  s = require('../src/validators/request');
const body = {
  name: ' Kebutuhan ',
  divisionId: '12345678-1234-4234-8234-123456789012',
  transactionTypeId: '12345678-1234-4234-8234-123456789013',
  amount: '9999999999999999.99',
  neededDate: '2028-02-29',
  activity: 'Kegiatan',
  impactRuleId: '12345678-1234-4234-8234-123456789014',
  substituteRuleId: '12345678-1234-4234-8234-123456789015',
};
describe('Kontrak permohonan', () => {
  it('menjaga nominal string dan tanggal kalender', () => {
    expect(s.create.parse(body).amount).toBe(body.amount);
    expect(s.create.parse(body).name).toBe('Kebutuhan');
    for (const neededDate of [
      '2026-02-29',
      '2026-13-01',
      '2026-04-31',
      'invalid',
      '0000-01-01',
    ]) {
      expect(s.create.safeParse({ ...body, neededDate }).success).toBe(false);
    }
  });
  it('menolak identitas, status, skor dan revisi palsu', () => {
    for (const key of ['userId', 'status', 'score', 'revision'])
      expect(s.create.safeParse({ ...body, [key]: 1 }).success).toBe(false);
    expect(s.update.safeParse({ ...body, revision: -1 }).success).toBe(false);
  });
  it('memvalidasi nominal, filter dan whitelist urutan', () => {
    for (const amount of ['0', '-1', '1e3', '1.001', '01', '10000000000000000'])
      expect(s.create.safeParse({ ...body, amount }).success).toBe(false);
    expect(s.query.parse({ scope: 'mine' }).limit).toBe(20);
    expect(s.query.safeParse({ sort: 'userId' }).success).toBe(false);
  });
});
