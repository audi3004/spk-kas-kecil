const { hasMenu } = require('../config/permissions');
const { Router } = require('express');
const schemas = require('../validators/ratingCriterion');
const { AppError } = require('../utils/errors');
const {
  createRatingCriterionController,
} = require('../controllers/ratingCriterionController');
module.exports = function ratingCriterionRoutes(service) {
  const r = Router();
  r.use((req, res, next) =>
    service
      ? next()
      : next(
          new AppError(
            503,
            'MODULE_UNAVAILABLE',
            'Modul rating kriteria belum tersedia.',
          ),
        ),
  );
  const c = createRatingCriterionController(service);
  const code = (req, res, next) => {
    req.params.code = schemas.params.parse(req.params).code;
    if (
      !hasMenu(req.auth.user, 'ratings') &&
      !['C3', 'C5'].includes(req.params.code)
    )
      return next(
        new AppError(403, 'FORBIDDEN', 'Hak akses hanya untuk kondisi C3/C5.'),
      );
    next();
  };
  r.get('/', async (req, res) => {
    const rows = await service.list();
    res.json({
      data: hasMenu(req.auth.user, 'ratings')
        ? rows
        : rows.filter((row) => ['C3', 'C5'].includes(row.code)),
    });
  });
  r.get('/:code', code, c.get);
  r.put(
    '/:code',
    code,
    (req, res, next) => {
      req.body = schemas.body(req.params.code).parse(req.body);
      next();
    },
    c.replace,
  );
  return r;
};
