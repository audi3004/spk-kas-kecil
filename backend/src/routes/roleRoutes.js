const { Router } = require('express');
const s = require('../validators/role');
const { AppError } = require('../utils/errors');
module.exports = (service) => {
  const r = Router(),
    c = require('../controllers/roleController')(service);
  r.use((req, res, next) =>
    service
      ? next()
      : next(
          new AppError(
            503,
            'MODULE_UNAVAILABLE',
            'Modul hak akses belum tersedia.',
          ),
        ),
  );
  const id = (req, res, next) => {
    s.params.parse(req.params);
    next();
  };
  const body = (schema) => (req, res, next) => {
    req.body = schema.parse(req.body);
    next();
  };
  r.get('/catalog', c.catalog);
  r.get('/', c.list);
  r.post('/', body(s.create), c.create);
  r.put('/:code', id, body(s.update), c.update);
  r.delete('/:code', id, body(s.revision), c.remove);
  return r;
};
