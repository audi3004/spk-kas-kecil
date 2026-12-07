const { Op, fn, col, where, QueryTypes, Transaction } = require('sequelize');
const {
  db,
  PriorityBatch,
  Request,
  Division,
  TransactionType,
  User,
  RatingCriterion,
  RatingRule,
} = require('../models');
const modelRepo = require('./weightModelRepository');
const metadata = [
  'id',
  'name',
  'referenceDate',
  'overduePolicy',
  'modelId',
  'modelVersion',
  'candidateCount',
  'rankedCount',
  'excludedCount',
  'totalAmount',
  'createdBy',
  'createdByName',
  'createdAt',
];
module.exports = {
  transaction: (fn) =>
    db.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ },
      fn,
    ),
  active: modelRepo.active,
  criteria: (transaction) =>
    RatingCriterion.findAll({
      include: { model: RatingRule, as: 'rules' },
      transaction,
      order: [['code', 'ASC']],
    }),
  async options(transaction) {
    return {
      divisions: await Division.findAll({
        transaction,
        attributes: ['id', 'name'],
        order: [['name', 'ASC']],
      }),
      transactionTypes: await TransactionType.findAll({
        transaction,
        attributes: ['id', 'divisionId', 'name'],
        order: [['name', 'ASC']],
      }),
    };
  },
  async candidates(filters, transaction) {
    const search = filters.search;
    const rows = await Request.findAll({
      where: {
        status: 'VERIFIED',
        ...(filters.divisionId ? { divisionId: filters.divisionId } : {}),
        ...(filters.transactionTypeId
          ? { transactionTypeId: filters.transactionTypeId }
          : {}),
        ...(filters.neededFrom || filters.neededTo
          ? {
              neededDate: {
                ...(filters.neededFrom ? { [Op.gte]: filters.neededFrom } : {}),
                ...(filters.neededTo ? { [Op.lte]: filters.neededTo } : {}),
              },
            }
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
      include: [
        { model: Division, as: 'division', attributes: ['id', 'code', 'name'] },
        {
          model: TransactionType,
          as: 'transactionType',
          attributes: ['id', 'divisionId', 'code', 'name', 'importanceScore'],
        },
        {
          model: User,
          as: 'applicant',
          attributes: ['id', 'name', 'username'],
        },
      ],
      order: [['id', 'ASC']],
      limit: 501,
      transaction,
    });
    if (rows.length > 500) return { tooMany: true };
    if (!rows.length) return { items: [] };
    const events = await db.query(
      `SELECT e.request_id AS requestId,e.actor_id AS actorId,e.actor_name AS actorName,e.revision,e.snapshot,e.created_at AS createdAt FROM request_events e JOIN (SELECT request_id,MAX(revision) AS revision FROM request_events WHERE request_id IN (:ids) AND action='VERIFY' GROUP BY request_id) v ON v.request_id=e.request_id AND v.revision=e.revision`,
      {
        replacements: { ids: rows.map((r) => r.id) },
        type: QueryTypes.SELECT,
        transaction,
      },
    );
    const map = new Map(
      events.map((e) => [
        e.requestId,
        {
          ...e,
          snapshot:
            typeof e.snapshot === 'string'
              ? JSON.parse(e.snapshot)
              : e.snapshot,
        },
      ]),
    );
    return {
      items: rows.map((row) => ({
        request: row.toJSON(),
        verification: map.get(row.id) || null,
      })),
    };
  },
  create: (data, transaction) => PriorityBatch.create(data, { transaction }),
  get: (id, transaction) => PriorityBatch.findByPk(id, { transaction }),
  list: (query, transaction) =>
    PriorityBatch.findAndCountAll({
      attributes: metadata,
      transaction,
      where: query.search
        ? {
            [Op.and]: [
              where(fn('LOCATE', query.search, col('name')), { [Op.gt]: 0 }),
            ],
          }
        : {},
      limit: query.limit,
      offset: query.offset,
      order: [
        [query.sort, query.direction],
        ['id', 'ASC'],
      ],
    }),
};
