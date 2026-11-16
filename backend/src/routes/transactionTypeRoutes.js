const { Router } = require('express');
const schemas = require('../validators/transactionType');
const { AppError } = require('../utils/errors');
const {
  createTransactionTypeController,
} = require('../controllers/transactionTypeController');
module.exports = function transactionTypeRoutes(service) {
  const r = Router();
  r.use((req, res, next) =>
    service
      ? next()
      : next(
          new AppError(
            503,
            'MODULE_UNAVAILABLE',
            'Modul jenis transaksi belum tersedia.',
          ),
        ),
  );
  const c = createTransactionTypeController(service);
  const id = (req, res, next) => {
    req.params.id = schemas.params.parse(req.params).id;
    next();
  };
  const body = (req, res, next) => {
    req.body = schemas.body.parse(req.body);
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
  r.post('/', body, c.create);
  r.get('/:id', id, c.get);
  r.put('/:id', id, body, c.update);
  r.delete('/:id', id, c.remove);
  return r;
};
