const { hasMenu } = require('../config/permissions');
const { AppError } = require('../utils/errors');
const authenticate = (service) => async (req, res, next) => {
  try {
    const match = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
    if (!match) throw new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk.');
    req.auth = await service.authenticate(match[1]);
    next();
  } catch (e) {
    next(e);
  }
};
const authorize =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.auth.user.role)
      ? next()
      : next(new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses.'));
// Dipakai oleh fitur record mendatang; pemilik berasal dari record database, bukan body.
const requireOwner = (user, record) => {
  if (record.userId !== user.id)
    throw new AppError(403, 'FORBIDDEN', 'Data bukan milik Anda.');
};
const requireMenu =
  (...keys) =>
  (req, res, next) =>
    keys.some((key) => hasMenu(req.auth.user, key))
      ? next()
      : next(
          new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses menu ini.'),
        );
module.exports = { authenticate, authorize, requireOwner, requireMenu };
