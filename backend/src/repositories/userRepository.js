const { Op, fn, col, where } = require('sequelize');
const { db, User, Role, Session } = require('../models');
const attributes = [
  'id',
  'username',
  'name',
  'roleCode',
  'active',
  'revision',
  'createdAt',
  'updatedAt',
];
module.exports = {
  roles: () => Role.findAll({ order: [['name', 'ASC']] }),
  transaction: (callback) => db.transaction(callback),
  lockAdminRole: (transaction) =>
    Role.findByPk('ADMINISTRATOR', {
      transaction,
      lock: transaction.LOCK.UPDATE,
    }),
  get: (id, transaction, lock = false) =>
    User.findByPk(id, {
      attributes,
      transaction,
      ...(lock ? { lock: transaction.LOCK.UPDATE } : {}),
    }),
  findRole: (code, transaction) => Role.findByPk(code, { transaction }),
  create: (data, transaction) => User.create(data, { transaction }),
  update: (row, data, transaction) => row.update(data, { transaction }),
  revokeSessions: (userId, transaction) =>
    Session.update(
      { revokedAt: new Date() },
      { where: { userId, revokedAt: null }, transaction },
    ),
  list: ({ search, roleCode, active, sort, direction, limit, offset }) =>
    User.findAndCountAll({
      attributes,
      where: {
        ...(roleCode ? { roleCode } : {}),
        ...(active === undefined ? {} : { active }),
        ...(search
          ? {
              [Op.or]: ['username', 'name'].map((field) =>
                where(fn('LOCATE', search, col(field)), { [Op.gt]: 0 }),
              ),
            }
          : {}),
      },
      limit,
      offset,
      order: [
        [sort, direction],
        ['id', 'ASC'],
      ],
    }),
};
