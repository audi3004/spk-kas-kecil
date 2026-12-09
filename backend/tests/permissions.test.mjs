import { it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { hasMenu, canReadAll, canCreate } = require('../src/config/permissions');
const schemas = require('../src/validators/role');
it('hak akses dinamis membatasi menu, data sendiri dan pembuatan', () => {
  const user = {
    role: 'CUSTOM',
    menuKeys: ['requests'],
    requestScope: 'OWN',
    canCreateRequests: false,
  };
  expect(hasMenu(user, 'users')).toBe(false);
  expect(canReadAll(user)).toBe(false);
  expect(canCreate(user)).toBe(false);
  expect(canReadAll({ ...user, requestScope: 'ALL' })).toBe(true);
  expect(hasMenu({ ...user, active: false }, 'requests')).toBe(false);
  expect(hasMenu({ role: 'UNKNOWN' }, 'roles')).toBe(false);
});
it('validasi role menolak menu palsu dan field eskalasi', () => {
  const role = { code: 'CUSTOM', name: 'Custom', menuKeys: ['requests'] };
  expect(schemas.create.parse(role).requestScope).toBe('OWN');
  for (const value of [
    { ...role, menuKeys: ['fake'] },
    { ...role, menuKeys: ['requests', 'requests'] },
    { ...role, menuKeys: [] },
    { ...role, admin: true },
    { ...role, requestScope: '*' },
  ])
    expect(schemas.create.safeParse(value).success).toBe(false);
});

it('memisahkan checker dan approver tanpa pengecualian koreksi untuk administrator', () => {
  const { canCheck, canApprove } = require('../src/config/permissions');
  const checker = {
    role: 'CUSTOM',
    menuKeys: ['approvals'],
    approvalStage: 'CHECKER',
  };
  expect(canCheck(checker)).toBe(true);
  expect(canApprove(checker)).toBe(false);
  expect(canCheck({ ...checker, approvalStage: 'APPROVER' })).toBe(false);
  expect(canApprove({ ...checker, approvalStage: 'APPROVER' })).toBe(true);
  expect(canCheck({ role: 'ADMINISTRATOR' })).toBe(false);
  expect(canApprove({ role: 'ADMINISTRATOR' })).toBe(true);
  expect(canCheck({ ...checker, menuKeys: [] })).toBe(false);
  expect(
    schemas.create.safeParse({
      code: 'CUSTOM',
      name: 'Custom',
      menuKeys: ['approvals'],
      approvalStage: 'BOTH',
    }).success,
  ).toBe(false);
});

it('izin ratings membuka satu modul C1-C5; kunci menu lama tidak ditawarkan', () => {
  const { keys, catalog } = require('../src/config/permissions');
  expect(keys).toContain('ratings');
  expect(keys).not.toContain('conditions');
  expect(keys).not.toContain('transactionTypes');
  expect(catalog.filter((menu) => menu.key === 'ratings')).toHaveLength(1);
  expect(
    schemas.create.safeParse({
      code: 'RATING_EDITOR',
      name: 'Pengelola Rating',
      menuKeys: ['ratings'],
    }).success,
  ).toBe(true);
  expect(hasMenu({ role: 'CUSTOM', menuKeys: ['ratings'] }, 'ratings')).toBe(
    true,
  );
  expect(hasMenu({ role: 'CUSTOM', menuKeys: ['dashboard'] }, 'ratings')).toBe(
    false,
  );
});
