const { z } = require('zod');
const { listQuerySchema } = require('./listQuery');
const body = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, 'Kode wajib diisi.')
      .max(32)
      .regex(
        /^[A-Za-z0-9_-]+$/,
        'Kode hanya berisi huruf, angka, tanda hubung atau garis bawah.',
      )
      .transform((v) => v.toUpperCase()),
    divisionId: z.string().uuid('Pilih bagian yang valid.'),
    name: z
      .string()
      .trim()
      .min(1, 'Nama jenis transaksi wajib diisi.')
      .max(190),
    example: z
      .string()
      .trim()
      .max(500)
      .optional()
      .default('')
      .transform((v) => v || null),
    importanceScore: z
      .number()
      .int()
      .min(1, 'Pilih tingkat kepentingan 1-5.')
      .max(5, 'Pilih tingkat kepentingan 1-5.'),
  })
  .strict();
const params = z
  .object({ id: z.string().uuid('ID jenis transaksi tidak valid.') })
  .strict();
const query = listQuerySchema(
  ['name', 'code', 'importanceScore', 'createdAt'],
  {
    search: z.string().trim().max(190).default(''),
    divisionId: z.string().uuid().optional(),
    importanceScore: z.coerce.number().int().min(1).max(5).optional(),
  },
);
module.exports = { body, params, query };
