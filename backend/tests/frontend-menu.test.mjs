import { it, expect } from 'vitest';
import {
  canAccess,
  firstMenuPath,
  roleName,
  menus,
} from '../../frontend/src/app/menu.js';
it('aman sebelum profil dipulihkan dan setelah logout', () => {
  for (const user of [null, undefined]) {
    expect(canAccess(user, menus[0])).toBe(false);
    expect(firstMenuPath(user)).toBe('/login');
    expect(roleName(user)).toBe('');
  }
});
it('menunggu profil lengkap tanpa memberi akses dari role saja', () => {
  for (const user of [
    { role: 'ADMINISTRATOR' },
    { menuKeys: null },
    { menuKeys: [] },
    { menuKeys: 'dashboard' },
  ]) {
    expect(canAccess(user, menus[0])).toBe(false);
    expect(firstMenuPath(user)).toBe('/akses-ditolak');
  }
});
it('mengarah ke menu yang benar setelah profil tersedia termasuk role tanpa dashboard', () => {
  expect(firstMenuPath({ menuKeys: ['dashboard', 'requests'] })).toBe(
    '/dashboard',
  );
  expect(firstMenuPath({ menuKeys: ['roles'] })).toBe(
    '/administrator/hak-akses',
  );
  expect(
    canAccess(
      { menuKeys: ['requests'] },
      menus.find((m) => m.key === 'roles'),
    ),
  ).toBe(false);
  expect(roleName({ role: 'CUSTOM', roleName: 'Operator' })).toBe('Operator');
});

it('rating C1-C5 memakai satu menu tanpa menu master duplikat', () => {
  const rating = menus.filter((menu) => menu.key === 'ratings');
  expect(rating).toHaveLength(1);
  expect(firstMenuPath({ menuKeys: ['ratings'] })).toBe(
    '/pengaturan/rating-kriteria',
  );
  expect(
    menus.some((menu) => ['conditions', 'transactionTypes'].includes(menu.key)),
  ).toBe(false);
});
