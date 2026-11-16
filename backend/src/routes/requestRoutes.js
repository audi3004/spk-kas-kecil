const { Router } = require('express');
const s = require('../validators/request');
const { authorize } = require('../middlewares/auth');
const { AppError } = require('../utils/errors');
module.exports = (service) => {
  const r = Router(),
    c = require('../controllers/requestController').createRequestController(
      service,
    );
  r.use((req, res, next) =>
    service
      ? next()
      : next(
          new AppError(
            503,
            'MODULE_UNAVAILABLE',
            'Modul permohonan belum tersedia.',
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
  const write = authorize('PEMOHON', 'ADMINISTRATOR');
  r.get('/options', c.options);
  r.get(
    '/',
    (req, res, next) => {
      req.validatedQuery = s.query.parse(req.query);
      next();
    },
    c.list,
  );
  r.post('/', write, body(s.create), c.create);
  r.get('/:id', id, c.get);
  r.put('/:id', write, id, body(s.update), c.update);
  r.post(
    '/:id/review',
    authorize('KEUANGAN', 'ADMINISTRATOR'),
    id,
    body(s.review),
    c.review,
  );
  r.post('/:id/submit', write, id, body(s.revision), c.submit);
  r.delete('/:id', write, id, body(s.revision), c.remove);
  return r;
};
