const { Router } = require('express');
const schemas = require('../validators/division');
const {
  createDivisionController,
} = require('../controllers/divisionController');
const { AppError } = require('../utils/errors');
module.exports = function divisionRoutes(service) {
  const r = Router();
  r.use((req, res, next) => {
    if (!service)
      return next(
        new AppError(
          503,
          'MODULE_UNAVAILABLE',
          'Modul divisi/bagian belum tersedia.',
        ),
      );
    next();
  });
  const c = createDivisionController(service);
  const id = (req, res, next) => {
    req.params.id = schemas.params.parse(req.params).id;
    next();
  };
  const body = (req, res, next) => {
    req.body = schemas.body.parse(req.body);
    next();
  };
  r.get(
    '/',
    (req, res, next) => {
      req.validatedQuery = schemas.query.parse(req.query);
      next();
    },
    c.list,
  );
  r.post('/', body, c.create);
  r.get('/:id', id, c.get);
  r.put('/:id', id, body, c.update);
  r.delete('/:id', id, c.remove);
  return r;
};
