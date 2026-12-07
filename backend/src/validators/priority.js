const { z } = require('zod');
const { listQuerySchema } = require('./listQuery');
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(v + 'T00:00:00Z');
    return (
      Number(v.slice(0, 4)) >= 1000 &&
      !isNaN(d) &&
      d.toISOString().slice(0, 10) === v
    );
  }, 'Tanggal tidak valid.');
const create = z
  .object({
    name: z.string().trim().min(1).max(120),
    referenceDate: date,
    overduePolicy: z.enum(['EXCLUDE', 'CLAMP_ZERO']),
    divisionId: z.uuid().optional(),
    transactionTypeId: z.uuid().optional(),
    neededFrom: date.optional(),
    neededTo: date.optional(),
    search: z.string().trim().max(120).default(''),
  })
  .strict()
  .refine((v) => !v.neededFrom || !v.neededTo || v.neededFrom <= v.neededTo, {
    message: 'Tanggal akhir harus setelah atau sama dengan tanggal awal.',
    path: ['neededTo'],
  });
module.exports = {
  create,
  params: z.object({ id: z.uuid() }).strict(),
  query: listQuerySchema(['createdAt', 'referenceDate', 'name'], {
    search: z.string().trim().max(120).default(''),
  }),
};
