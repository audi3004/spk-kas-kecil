import { it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const schemas = require('../src/validators/user');
const valid = {
  username: 'new_user',
  name: 'Nama',
  password: 'UserPassword123!',
  roleCode: 'PEMOHON',
};
it('kontrak tambah pengguna: username, role dan password baru', () => {
  expect(schemas.create.parse(valid)).toMatchObject({
    active: true,
    username: 'new_user',
  });
  for (const changed of [
    { password: 'short' },
    { password: '\u00e9'.repeat(37) },
    { roleCode: 'invalid role' },
    { name: ' ' },
    { active: 'true' },
    { passwordHash: 'spoof' },
  ])
    expect(schemas.create.safeParse({ ...valid, ...changed }).success).toBe(
      false,
    );
});
it('update/reset tidak menerima field privilege tambahan dan wajib revisi', () => {
  expect(
    schemas.update.safeParse({
      username: 'user',
      name: 'Nama',
      roleCode: 'PEMOHON',
      active: true,
    }).success,
  ).toBe(false);
  expect(
    schemas.resetPassword.safeParse({
      revision: 0,
      password: 'UserPassword123!',
      roleCode: 'ADMINISTRATOR',
    }).success,
  ).toBe(false);
});
it('query status false diproses sebagai boolean false dan sort whitelist', () => {
  expect(schemas.query.parse({ active: 'false' }).active).toBe(false);
  expect(schemas.query.parse({}).active).toBeUndefined();
  expect(schemas.query.safeParse({ sort: 'passwordHash' }).success).toBe(false);
});
