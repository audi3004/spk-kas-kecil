const { z } = require('zod');
const { listQuerySchema } = require('./listQuery');
const code = z.enum(['C1', 'C2', 'C3', 'C4', 'C5']);
const criteria = z
  .array(code)
  .min(2)
  .max(5)
  .refine(
    (v) => new Set(v).size === v.length,
    'Kriteria tidak boleh berulang.',
  );
const name = z.string().trim().min(1).max(120);
const answer = z
  .object({
    left: code,
    right: code,
    preferred: z.enum(['LEFT', 'RIGHT', 'EQUAL']),
    intensity: z.number().int().min(1).max(9),
  })
  .strict();
module.exports = {
  params: z.object({ id: z.string().uuid() }).strict(),
  create: z
    .object({
      name,
      criteriaCodes: criteria.default(['C1', 'C2', 'C3', 'C4', 'C5']),
    })
    .strict(),
  save: z
    .object({
      name,
      criteriaCodes: criteria,
      answers: z.array(answer).max(10),
      revision: z.number().int().min(0),
    })
    .strict(),
  revision: z.object({ revision: z.number().int().min(0) }).strict(),
  clone: z.object({ name: name.optional() }).strict().default({}),
  query: listQuerySchema(['version', 'name', 'createdAt'], {
    search: z.string().trim().max(120).default(''),
    status: z.enum(['DRAFT', 'ACTIVE', 'INACTIVE']).optional(),
  }),
};
