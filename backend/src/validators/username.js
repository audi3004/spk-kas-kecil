const { z } = require('zod');
module.exports = z
  .string()
  .trim()
  .min(3, 'Username minimal 3 karakter.')
  .max(50, 'Username maksimal 50 karakter.')
  .regex(
    /^[A-Za-z0-9_.-]+$/,
    'Username hanya berisi huruf, angka, titik, garis bawah, atau tanda hubung.',
  );
