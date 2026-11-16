const { z } = require('zod');
const username = require('./username');
const login = z
  .object({
    username: username.transform((v) => v.toLowerCase()),
    password: z
      .string()
      .min(1)
      .refine(
        (v) => Buffer.byteLength(v, 'utf8') <= 72,
        'Kata sandi maksimal 72 byte.',
      ),
  })
  .strict();
module.exports = login;
