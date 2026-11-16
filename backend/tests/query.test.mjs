import { it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { listQuerySchema } = require('../src/validators/listQuery');
it('query membatasi pagination, sort, dan filter ke whitelist', () => {
  const schema = listQuerySchema(['createdAt', 'name']);
  expect(schema.parse({ page: '2', pageSize: '10' })).toMatchObject({
    offset: 10,
    limit: 10,
    sort: 'createdAt',
  });
  for (const query of [
    { page: 0 },
    { pageSize: 101 },
    { sort: 'passwordHash' },
    { direction: 'DROP TABLE' },
    { userId: 'other' },
  ])
    expect(schema.safeParse(query).success).toBe(false);
});
