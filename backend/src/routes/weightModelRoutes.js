const { Router } = require('express');
const schemas = require('../validators/weightModel');
const { AppError } = require('../utils/errors');
const {
  createWeightModelController,
} = require('../controllers/weightModelController');
module.exports = function weightModelRoutes(service) {
  const r = Router();
  r.use((req, res, next) =>
    service
      ? next()
      : next(
          new AppError(
            503,
            'MODULE_UNAVAILABLE',
            'Modul bobot belum tersedia.',
          ),
        ),
  );
  const c = createWeightModelController(service);
  const id = (req, res, next) => {
    req.params.id = schemas.params.parse(req.params).id;
    next();
  };
  const body = (schema) => (req, res, next) => {
    req.body = schema.parse(req.body);
    next();
  };
  r.get('/options', c.options);
  r.get('/active', c.active);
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
  r.put('/:id', id, body(schemas.save), c.save);
  r.delete('/:id', id, body(schemas.revision), c.remove);
  r.post('/:id/clone', id, body(schemas.clone), c.clone);
  for (const action of ['calculate', 'activate', 'deactivate'])
    r.post('/:id/' + action, id, body(schemas.revision), c[action]);
  return r;
};
