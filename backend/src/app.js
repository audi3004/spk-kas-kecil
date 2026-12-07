const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const pinoHttp = require('pino-http');
const { ZodError } = require('zod');
const routes = require('./routes');
const { AppError } = require('./utils/errors');
const logger = require('./config/logger');
function createApp({
  service,
  env,
  ready = async () => {},
  divisionService,
  transactionTypeService,
  ratingCriterionService,
  weightModelService,
  userService,
  requestService,
  roleService,
  dashboardService,
  priorityService,
}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(
    pinoHttp({
      logger:
        env.NODE_ENV === 'test'
          ? logger.child({}, { level: 'silent' })
          : logger,
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: env.origins, credentials: true }));
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());
  app.use(
    '/api/v1',
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    routes(
      service,
      env,
      ready,
      divisionService,
      transactionTypeService,
      ratingCriterionService,
      weightModelService,
      userService,
      requestService,
      roleService,
      dashboardService,
      priorityService,
    ),
  );
  app.use((req, res) =>
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' },
    }),
  );
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof ZodError)
      return res.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Isian tidak valid.',
          details: err.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
      });
    const known = err instanceof AppError;
    const status = known
      ? err.status
      : err.name === 'SequelizeUniqueConstraintError'
        ? 409
        : err.type === 'entity.parse.failed'
          ? 400
          : err.type === 'entity.too.large'
            ? 413
            : 500;
    if (status >= 500) req.log.error({ err }, 'Request gagal');
    const errors = {
      400: ['BAD_REQUEST', 'JSON request tidak valid.'],
      409: ['CONFLICT', 'Data sudah digunakan.'],
      413: ['PAYLOAD_TOO_LARGE', 'Request terlalu besar.'],
      500: ['INTERNAL_ERROR', 'Terjadi kesalahan server.'],
    };
    const [code, message] = known ? [err.code, err.message] : errors[status];
    res.status(status).json({ error: { code, message } });
  });
  return app;
}
module.exports = { createApp };
