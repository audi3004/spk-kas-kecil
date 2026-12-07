const { Router } = require('express');
const { AppError } = require('../utils/errors');
module.exports = (service) => {
  const r = Router();
  r.get(
    '/',
    (req, res, next) => {
      if (Object.keys(req.query).length)
        return next(
          new AppError(
            422,
            'INVALID_QUERY',
            'Dashboard tidak menerima filter scope atau identitas dari client.',
          ),
        );
      if (!service)
        return next(
          new AppError(503, 'MODULE_UNAVAILABLE', 'Dashboard belum tersedia.'),
        );
      next();
    },
    require('../controllers/dashboardController')(service),
  );
  return r;
};
