const { Op } = require('sequelize');
const { db, WeightModel, WeightModelState } = require('../models');
module.exports = {
  transaction: (callback) => db.transaction(callback),
  lockState: (transaction) =>
    WeightModelState.findByPk(1, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    }),
  get: (id, transaction, lock = false) =>
    WeightModel.findByPk(id, {
      transaction,
      ...(lock ? { lock: transaction.LOCK.UPDATE } : {}),
    }),
  create: (data, transaction) => WeightModel.create(data, { transaction }),
  update: (row, data, transaction) => row.update(data, { transaction }),
  updateState: (row, data, transaction) => row.update(data, { transaction }),
  children: (id, transaction) =>
    WeightModel.count({ where: { parentId: id }, transaction }),
  remove: (row, transaction) => row.destroy({ transaction }),
  async active(transaction) {
    // Satu SELECT menjaga pointer dan model aktif berasal dari snapshot database yang sama.
    const state = await WeightModelState.findByPk(1, {
      transaction,
      include: { model: WeightModel, as: 'activeModel' },
    });
    return state?.activeModel || null;
  },
  list: ({ limit, offset, sort, direction, status, search }, transaction) =>
    WeightModel.findAndCountAll({
      transaction,
      where: {
        ...(status ? { status } : {}),
        ...(search
          ? {
              name: {
                [Op.like]: '%' + search.replace(/[\\%_]/g, '\\$&') + '%',
              },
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
