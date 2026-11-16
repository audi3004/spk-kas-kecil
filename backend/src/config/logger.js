module.exports = require('pino')({
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      'req.body',
      'password',
      'accessToken',
      'refreshToken',
    ],
    censor: '[REDACTED]',
  },
});
