const { z } = require('zod');
const { listQuerySchema } = require('./listQuery');
const { statuses } = require('../domain/requestWorkflow');
const text = (max) => z.string().trim().min(1, 'Wajib diisi.').max(max);
const fields = {
  name: text(190),
  divisionId: z.uuid(),
  transactionTypeId: z.uuid(),
  activity: text(500),
  amount: z
    .string()
    .regex(
      /^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/,
      'Nominal maksimal 16 digit dan 2 desimal.',
    )
    .refine((v) => Number(v) > 0, 'Nominal harus lebih dari nol.'),
  neededDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((v) => {
      const d = new Date(v + 'T00:00:00Z');
      return (
        Number(v.slice(0, 4)) >= 1000 &&
        !isNaN(d) &&
        d.toISOString().slice(0, 10) === v
      );
    }, 'Tanggal tidak valid.'),
  impactRuleId: z.uuid(),
  substituteRuleId: z.uuid(),
};
module.exports = {
  create: z.object(fields).strict(),
  update: z
    .object({ ...fields, revision: z.number().int().nonnegative() })
    .strict(),
  revision: z.object({ revision: z.number().int().nonnegative() }).strict(),
  review: z.discriminatedUnion('action', [
    z
      .object({
        action: z.literal('START_REVIEW'),
        revision: z.number().int().nonnegative(),
        note: z.string().trim().max(2000).default(''),
      })
      .strict(),
    z
      .object({
        action: z.enum(['UPDATE_REVIEW', 'RETURN', 'VERIFY']),
        revision: z.number().int().nonnegative(),
        note: text(2000),
        impactRuleId: z.uuid().optional(),
        substituteRuleId: z.uuid().optional(),
      })
      .strict(),
    z
      .object({
        action: z.enum(['APPROVE', 'REJECT']),
        revision: z.number().int().nonnegative(),
        note: text(2000),
      })
      .strict(),
  ]),
  params: z.object({ id: z.uuid() }).strict(),
  query: listQuerySchema(['createdAt', 'name', 'amount', 'neededDate'], {
    search: z.string().trim().max(190).default(''),
    status: z.enum(statuses).optional(),
    view: z.enum(['requests', 'approval']).default('requests'),
    scope: z.enum(['mine', 'all']).default('mine'),
  }),
};
