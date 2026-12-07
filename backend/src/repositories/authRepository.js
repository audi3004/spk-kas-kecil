const { db, User, Session, Role } = require('../models');
module.exports = {
  findByUsername: (username) =>
    User.findOne({ where: { username }, include: Role }),
  findUser: (id) => User.findByPk(id, { include: Role }),
  findSession: (id) => Session.findByPk(id),
  createSession: (data, expected) =>
    db.transaction(async (transaction) => {
      const user = await User.findByPk(data.userId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (
        !user?.active ||
        user.passwordHash !== expected.passwordHash ||
        user.revision !== expected.revision
      )
        return false;
      await Session.create(data, { transaction });
      return true;
    }),
  revoke: (id) => Session.update({ revokedAt: new Date() }, { where: { id } }),
  rotate: async (id, callback) =>
    db.transaction(async (transaction) => {
      const session = await Session.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      return callback(
        session,
        async (changes) => session.update(changes, { transaction }),
        (id) => User.findByPk(id, { transaction, include: Role }),
      );
    }),
};
