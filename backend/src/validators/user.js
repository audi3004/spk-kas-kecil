const { z } = require('zod');
const username = require('./username');
const { listQuerySchema } = require('./listQuery');
const password = z
  .string()
  .min(12, 'Password minimal 12 karakter.')
  .refine(
    (v) => Buffer.byteLength(v, 'utf8') <= 72,
    'Password maksimal 72 byte UTF-8.',
  );
const fields = {
  username,
  name: z.string().trim().min(1, 'Nama wajib diisi.').max(120),
  roleCode: z
    .string()
    .regex(/^[A-Z][A-Z0-9_]{2,31}$/, 'Kode hak akses tidak valid.'),
  active: z.boolean(),
};
module.exports = {
  params: z.object({ id: z.string().uuid() }).strict(),
  create: z
    .object({ ...fields, active: fields.active.default(true), password })
    .strict(),
  update: z.object({ ...fields, revision: z.number().int().min(0) }).strict(),
  resetPassword: z
    .object({ password, revision: z.number().int().min(0) })
    .strict(),
  query: listQuerySchema(['username', 'name', 'createdAt'], {
    search: z.string().trim().max(120).default(''),
    roleCode: fields.roleCode.optional(),
    active: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
};
