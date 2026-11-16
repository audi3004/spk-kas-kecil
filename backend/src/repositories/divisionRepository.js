const { Op, fn, col, where } = require('sequelize');
const { Division } = require('../models');
module.exports = {
  list: ({ search, limit, offset, sort, direction }) =>
    Division.findAndCountAll({
      // LOCATE memperlakukan %, _ dan backslash sebagai karakter pencarian biasa.
      where: search
        ? {
            [Op.or]: [
              where(fn('LOCATE', search, col('code')), { [Op.gt]: 0 }),
              where(fn('LOCATE', search, col('name')), { [Op.gt]: 0 }),
            ],
          }
        : {},
      limit,
      offset,
      order: [
        [sort, direction],
        ['id', 'ASC'],
      ],
    }),
  find: (id) => Division.findByPk(id),
  create: (data) => Division.create(data),
  async update(id, data) {
    await Division.update(data, { where: { id } });
    return Division.findByPk(id);
  },
  remove: (id) => Division.destroy({ where: { id } }),
};
