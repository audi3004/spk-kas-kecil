const { z } = require('zod');
const { keys } = require('../config/permissions');
const code = z
  .string()
  .regex(
    /^[A-Z][A-Z0-9_]{2,31}$/,
    'Kode 3-32 karakter, huruf besar, angka atau garis bawah.',
  );
const fields = {
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).default(''),
  menuKeys: z
    .array(z.enum(keys))
    .min(1)
    .max(keys.length)
    .refine((v) => new Set(v).size === v.length, 'Menu tidak boleh berulang.'),
  requestScope: z.enum(['OWN', 'ALL']).default('OWN'),
  canCreateRequests: z.boolean().default(false),
  approvalStage: z.enum(['NONE', 'CHECKER', 'APPROVER']).default('NONE'),
  active: z.boolean().default(true),
};
module.exports = {
  params: z.object({ code }).strict(),
  create: z.object({ code, ...fields }).strict(),
  update: z
    .object({ ...fields, revision: z.number().int().nonnegative() })
    .strict(),
  revision: z.object({ revision: z.number().int().nonnegative() }).strict(),
};
