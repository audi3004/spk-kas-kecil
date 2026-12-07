const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { authenticate, authorize, requireMenu } = require('../middlewares/auth');
const { createAuthController } = require('../controllers/authController');
const schema = require('../validators/auth');
const { AppError } = require('../utils/errors');
module.exports = function routes(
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
) {
  const r = express.Router();
  const c = createAuthController(service, env);
  const auth = authenticate(service);
  const limit = rateLimit({
    windowMs: 900000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) =>
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT',
          message: 'Terlalu banyak percobaan. Coba lagi nanti.',
        },
      }),
  });
  const origin = (req, res, next) => {
    if (!env.origins.includes(req.get('origin')))
      return next(
        new AppError(403, 'ORIGIN_REJECTED', 'Origin request tidak diizinkan.'),
      );
    next();
  };
  r.get('/health', (req, res) => res.json({ data: { status: 'ok' } }));
  r.get('/ready', async (req, res, next) => {
    try {
      await ready();
      res.json({ data: { status: 'ready' } });
    } catch {
      next(
        new AppError(503, 'DATABASE_UNAVAILABLE', 'Database belum tersedia.'),
      );
    }
  });
  r.post(
    '/auth/login',
    origin,
    limit,
    (req, res, next) => {
      req.body = schema.parse(req.body);
      next();
    },
    c.login,
  );
  r.post('/auth/refresh', origin, limit, c.refresh);
  r.post('/auth/logout', origin, c.logout);
  r.get('/auth/me', auth, c.me);
  // Endpoint fondasi nyata untuk memverifikasi izin, belum endpoint transaksi bisnis.
  for (const [path, role] of [
    ['pemohon', 'PEMOHON'],
    ['keuangan', 'KEUANGAN'],
    ['administrator', 'ADMINISTRATOR'],
  ])
    r.get('/access/' + path, auth, authorize(role), (req, res) =>
      res.json({ data: { role: req.auth.user.role, allowed: true } }),
    );
  r.use(
    '/divisions',
    auth,
    requireMenu('divisions'),
    require('./divisionRoutes')(divisionService),
  );
  r.use(
    '/transaction-types',
    auth,
    requireMenu('transactionTypes'),
    require('./transactionTypeRoutes')(transactionTypeService),
  );
  r.get(
    '/importance-levels',
    auth,
    requireMenu('transactionTypes'),
    async (req, res) => {
      if (!transactionTypeService)
        throw new AppError(
          503,
          'MODULE_UNAVAILABLE',
          'Modul jenis transaksi belum tersedia.',
        );
      res.json({ data: await transactionTypeService.levels() });
    },
  );
  r.use(
    '/rating-criteria',
    auth,
    requireMenu('ratings', 'conditions'),
    require('./ratingCriterionRoutes')(ratingCriterionService),
  );
  r.use(
    '/weight-models',
    auth,
    requireMenu('weights'),
    require('./weightModelRoutes')(weightModelService),
  );
  r.use(
    '/users',
    auth,
    requireMenu('users'),
    require('./userRoutes')(userService),
  );
  r.use(
    '/roles',
    auth,
    requireMenu('roles'),
    require('./roleRoutes')(roleService),
  );
  r.use(
    '/requests',
    auth,
    requireMenu('requests', 'approvals'),
    require('./requestRoutes')(requestService),
  );
  r.use(
    '/dashboard',
    auth,
    requireMenu('dashboard'),
    require('./dashboardRoutes')(dashboardService),
  );
  r.use(
    '/priorities',
    auth,
    requireMenu('priorities'),
    require('./priorityRoutes')(priorityService),
  );
  return r;
};
