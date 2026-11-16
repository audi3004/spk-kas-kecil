const { z } = require('zod');
// Setiap fitur memasok whitelist kolom; jangan meneruskan query mentah ke ORM.
function listQuerySchema(sortFields, filterShape = {}) {
  if (!sortFields.length) throw new Error('Whitelist sort wajib diisi.');
  return z
    .object({
      page: z.coerce.number().int().min(1).max(100000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
      sort: z.enum(sortFields).default(sortFields[0]),
      direction: z.enum(['ASC', 'DESC']).default('DESC'),
      ...filterShape,
    })
    .strict()
    .transform(({ page, pageSize, ...rest }) => ({
      ...rest,
      page,
      pageSize,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    }));
}
module.exports = { listQuerySchema };
