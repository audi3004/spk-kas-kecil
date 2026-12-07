const { Router } = require('express');
const s = require('../validators/priority');
const { AppError } = require('../utils/errors');
module.exports = (service) => {
  const r = Router(),
    c = require('../controllers/priorityController')(service);
  r.use((req, res, next) =>
    service
      ? next()
      : next(
          new AppError(
            503,
            'MODULE_UNAVAILABLE',
            'Modul prioritas belum tersedia.',
          ),
        ),
  );
  r.get('/options', c.options);
  r.get(
    '/batches',
    (req, res, next) => {
      req.validatedQuery = s.query.parse(req.query);
      next();
    },
    c.list,
  );
  r.get(
    '/batches/:id',
    (req, res, next) => {
      s.params.parse(req.params);
      next();
    },
    c.get,
  );
  r.post(
    '/batches',
    (req, res, next) => {
      req.body = s.create.parse(req.body);
      next();
    },
    c.create,
  );
  return r;
};
