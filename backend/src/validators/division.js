const { z } = require('zod');
const { listQuerySchema } = require('./listQuery');
const body = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, 'Kode wajib diisi.')
      .max(32, 'Kode maksimal 32 karakter.')
      .regex(
        /^[A-Za-z0-9_-]+$/,
        'Kode hanya berisi huruf, angka, tanda hubung atau garis bawah.',
      )
      .transform((v) => v.toUpperCase()),
    name: z
      .string()
      .trim()
      .min(1, 'Nama wajib diisi.')
      .max(120, 'Nama maksimal 120 karakter.'),
    description: z
      .string()
      .trim()
      .max(500, 'Keterangan maksimal 500 karakter.')
      .optional()
      .default('')
      .transform((v) => v || null),
  })
  .strict();
const params = z
  .object({ id: z.string().uuid('ID divisi/bagian tidak valid.') })
  .strict();
const query = listQuerySchema(['name', 'code', 'createdAt'], {
  search: z.string().trim().max(120).default(''),
});
module.exports = { body, params, query };
