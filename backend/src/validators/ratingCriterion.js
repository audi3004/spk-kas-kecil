const { z } = require('zod');
const { ruleIssues } = require('../domain/ratingConfig');
const params = z.object({ code: z.enum(['C2', 'C3', 'C4', 'C5']) }).strict();
const rule = z
  .object({
    id: z.string().uuid().optional(),
    label: z.string().trim().min(1, 'Nama kondisi wajib diisi.').max(120),
    description: z
      .string()
      .trim()
      .max(500)
      .optional()
      .default('')
      .transform((v) => v || null),
    active: z.boolean().default(true),
    score: z.number().int().min(1).max(5),
    lowerBound: z.string().nullable().default(null),
    upperBound: z.string().nullable().default(null),
  })
  .strict();
const body = (code) =>
  z
    .object({
      revision: z.number().int().min(0),
      timeBasis: z.enum(['NEED_DATE', 'WAITING_DAYS']).nullable().default(null),
      rules: z.array(rule).max(20),
    })
    .strict()
    .superRefine((data, ctx) => {
      for (const issue of ruleIssues(code, data))
        ctx.addIssue({ code: 'custom', ...issue });
    });
module.exports = { params, body };
