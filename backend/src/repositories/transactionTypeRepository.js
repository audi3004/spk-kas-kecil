const { Op, fn, col, where } = require('sequelize');
const { TransactionType, Division, ImportanceLevel } = require('../models');
const include = [
  { model: Division, as: 'division', attributes: ['id', 'code', 'name'] },
  {
    model: ImportanceLevel,
    as: 'importanceLevel',
    attributes: ['score', 'name', 'description'],
  },
];
const find = (id) => TransactionType.findByPk(id, { include });
module.exports = {
  list: ({
    search,
    divisionId,
    importanceScore,
    limit,
    offset,
    sort,
    direction,
  }) =>
    TransactionType.findAndCountAll({
      where: {
        ...(divisionId ? { divisionId } : {}),
        ...(importanceScore ? { importanceScore } : {}),
        ...(search
          ? {
              [Op.or]: ['code', 'name', 'example'].map((field) =>
                where(fn('LOCATE', search, col('TransactionType.' + field)), {
                  [Op.gt]: 0,
                }),
              ),
            }
          : {}),
      },
      include,
      limit,
      offset,
      distinct: true,
      order: [
        [sort, direction],
        ['id', 'ASC'],
      ],
    }),
  find,
  async create(data) {
    const row = await TransactionType.create(data);
    return find(row.id);
  },
  async update(id, data) {
    await TransactionType.update(data, { where: { id } });
    return find(id);
  },
  remove: (id) => TransactionType.destroy({ where: { id } }),
  findDivision: (id) => Division.findByPk(id, { attributes: ['id'] }),
  findImportance: (score) => ImportanceLevel.findByPk(score),
  divisions: () =>
    Division.findAll({
      attributes: ['id', 'code', 'name'],
      order: [
        ['name', 'ASC'],
        ['id', 'ASC'],
      ],
    }),
  levels: () => ImportanceLevel.findAll({ order: [['score', 'DESC']] }),
};
