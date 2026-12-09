const path = require('node:path');
require('dotenv').config({
  path: path.resolve(__dirname, '../../.env'),
  quiet: true,
});
const { z } = require('zod');
const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DB_HOST: z.string().default('127.0.0.1'),
  DB_PORT: z.coerce.number().default(3306),
  DB_NAME: z.string().default('spk_kas_kecil'),
  DB_USER: z.string().default('spk_app'),
  DB_PASSWORD: z.string().default(''),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ISSUER: z.string().default('spk-kas-kecil'),
  JWT_AUDIENCE: z.string().default('spk-web'),
  ACCESS_TTL_SECONDS: z.coerce.number().int().min(30).max(1800).default(600),
  REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});
const env = schema.parse(process.env);
if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET)
  throw new Error('Secret akses dan refresh harus berbeda');
if (
  (env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none') &&
  !env.COOKIE_SECURE
)
  throw new Error('Cookie Secure wajib untuk production / SameSite none');
module.exports = {
  ...env,
  origins: env.CORS_ORIGINS.split(',').map((v) => new URL(v.trim()).origin),
};
