const { Router } = require('express');
const schemas = require('../validators/user');
const { createUserController } = require('../controllers/userController');
const { AppError } = require('../utils/errors');
module.exports = function userRoutes(service) {
  const r = Router();
  r.use((req, res, next) =>
    service
      ? next()
      : next(
          new AppError(
            503,
            'MODULE_UNAVAILABLE',
            'Modul pengguna belum tersedia.',
          ),
        ),
  );
  const c = createUserController(service);
  const id = (req, res, next) => {
    req.params.id = schemas.params.parse(req.params).id;
    next();
  };
  const body = (schema) => (req, res, next) => {
    req.body = schema.parse(req.body);
    next();
  };
  r.get('/options', c.options);
  r.get(
    '/',
    (req, res, next) => {
      req.validatedQuery = schemas.query.parse(req.query);
      next();
    },
    c.list,
  );
  r.post('/', body(schemas.create), c.create);
  r.get('/:id', id, c.get);
  r.put('/:id', id, body(schemas.update), c.update);
  r.post(
    '/:id/reset-password',
    id,
    body(schemas.resetPassword),
    c.resetPassword,
  );
  return r;
};
