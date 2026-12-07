const { db, Role, User, Session } = require('../models');
const { Op, literal } = require('sequelize');
module.exports = {
  transaction: (fn) => db.transaction(fn),
  list: () => Role.findAll({ order: [['name', 'ASC']] }),
  get: (code, transaction, lock = false) =>
    Role.findByPk(code, {
      transaction,
      ...(lock ? { lock: transaction.LOCK.UPDATE } : {}),
    }),
  actor: (id, transaction) => User.findByPk(id, { transaction }),
  create: (data, transaction) => Role.create(data, { transaction }),
  update: (row, data, transaction) => row.update(data, { transaction }),
  remove: (row, transaction) => row.destroy({ transaction }),
  countUsers: (code, transaction) =>
    User.count({ where: { roleCode: code }, transaction }),
  async invalidate(code, transaction) {
    const users = await User.findAll({
      where: { roleCode: code },
      attributes: ['id'],
      transaction,
    });
    await User.update(
      { revision: literal('revision + 1') },
      { where: { roleCode: code }, transaction },
    );
    if (users.length)
      await Session.update(
        { revokedAt: new Date() },
        {
          where: {
            userId: { [Op.in]: users.map((u) => u.id) },
            revokedAt: null,
          },
          transaction,
        },
      );
  },
};
