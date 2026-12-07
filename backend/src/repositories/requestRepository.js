const { Op, fn, col, where } = require('sequelize');
const {
  db,
  Request,
  RequestEvent,
  RatingCriterion,
  RatingRule,
  Division,
  TransactionType,
  User,
} = require('../models');
const include = [
  { model: Division, as: 'division', attributes: ['id', 'name'] },
  { model: TransactionType, as: 'transactionType', attributes: ['id', 'name'] },
  { model: User, as: 'applicant', attributes: ['id', 'name', 'username'] },
];
module.exports = {
  lastVerifier: (requestId, transaction) =>
    RequestEvent.findOne({
      where: { requestId, action: 'VERIFY' },
      order: [['revision', 'DESC']],
      transaction,
    }),
  async conditionChoices() {
    return {
      impacts: await RatingRule.findAll({
        where: { criterionCode: 'C3', active: true },
        attributes: ['id', 'label', 'description'],
        order: [['position', 'ASC']],
      }),
      substitutes: await RatingRule.findAll({
        where: { criterionCode: 'C5', active: true },
        attributes: ['id', 'label', 'description'],
        order: [['position', 'ASC']],
      }),
    };
  },
  async condition(code, id, transaction) {
    if (!id) return null;
    const criterion = await RatingCriterion.findByPk(code, {
      transaction,
      lock: transaction.LOCK.SHARE,
    });
    const rule = await RatingRule.findOne({
      where: { id, criterionCode: code, active: true },
      transaction,
      lock: transaction.LOCK.SHARE,
    });
    return rule
      ? {
          id: rule.id,
          criterionCode: code,
          label: rule.label,
          description: rule.description,
          score: rule.score,
          criterionRevision: criterion.revision,
        }
      : null;
  },
  recordEvent: (data, transaction) =>
    RequestEvent.create(data, { transaction }),
  transaction: (fn) => db.transaction(fn),
  find: (id, transaction) =>
    Request.findByPk(id, {
      transaction,
      ...(transaction
        ? { lock: transaction.LOCK.UPDATE }
        : {
            include: [
              ...include,
              {
                model: RequestEvent,
                as: 'history',
                separate: true,
                order: [['revision', 'ASC']],
              },
            ],
          }),
    }),
  list: ({ userId, search, status, view, limit, offset, sort, direction }) =>
    Request.findAndCountAll({
      where: {
        ...(userId ? { userId } : {}),
        ...(status
          ? { status }
          : view === 'approval'
            ? { status: { [Op.ne]: 'DRAFT' } }
            : {}),
        ...(search
          ? {
              [Op.and]: [
                where(fn('LOCATE', search, col('Request.name')), {
                  [Op.gt]: 0,
                }),
              ],
            }
          : {}),
      },
      include,
      limit,
      offset,
      order: [
        [sort, direction],
        ['id', 'ASC'],
      ],
    }),
  options: async () => ({
    divisions: await Division.findAll({
      attributes: ['id', 'name'],
      order: [['name', 'ASC']],
    }),
    transactionTypes: await TransactionType.findAll({
      attributes: ['id', 'name', 'divisionId', 'example'],
      order: [['name', 'ASC']],
    }),
  }),
  transactionType: (id, transaction) =>
    TransactionType.findByPk(id, { transaction, lock: transaction.LOCK.SHARE }),
  create: (data, transaction) => Request.create(data, { transaction }),
  update: (row, data, transaction) => row.update(data, { transaction }),
  remove: (row, transaction) => row.destroy({ transaction }),
};
