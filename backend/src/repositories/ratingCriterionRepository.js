const { db, RatingCriterion, RatingRule } = require('../models');
const { AppError } = require('../utils/errors');
const { normalizeDecimal } = require('../domain/ratingConfig');
const { randomUUID } = require('node:crypto');
const shape = (row) => {
  const value = row.toJSON();
  value.rules.sort((a, b) => a.position - b.position);
  for (const rule of value.rules) {
    rule.lowerBound = rule.lowerBound === null ? null : String(rule.lowerBound);
    rule.upperBound = rule.upperBound === null ? null : String(rule.upperBound);
  }
  if (value.kind === 'DAYS')
    for (const rule of value.rules) {
      rule.lowerBound =
        rule.lowerBound === null ? null : rule.lowerBound.split('.')[0];
      rule.upperBound =
        rule.upperBound === null ? null : rule.upperBound.split('.')[0];
    }
  return value;
};
module.exports = {
  list: async () => {
    const rows = await RatingCriterion.findAll({
      include: { model: RatingRule, as: 'rules' },
      order: [['code', 'ASC']],
    });
    return rows.map(shape);
  },
  get: async (code) => {
    const row = await RatingCriterion.findByPk(code, {
      include: { model: RatingRule, as: 'rules' },
    });
    return row ? shape(row) : null;
  },
  replace: (code, data, userId) =>
    db.transaction(async (transaction) => {
      const row = await RatingCriterion.findByPk(code, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!row)
        throw new AppError(
          404,
          'CRITERION_NOT_FOUND',
          'Kriteria tidak ditemukan.',
        );
      if (row.revision !== data.revision)
        throw new AppError(
          409,
          'CONFIG_CHANGED',
          'Pengaturan telah diubah pengguna lain. Muat ulang sebelum menyimpan.',
        );
      const existing = await RatingRule.findAll({
        where: { criterionCode: code },
        transaction,
      });
      const allowed = new Set(existing.map((rule) => rule.id));
      if (data.rules.some((rule) => rule.id && !allowed.has(rule.id)))
        throw new AppError(
          422,
          'INVALID_RULE_ID',
          'ID aturan bukan milik kriteria ini.',
        );
      await RatingRule.destroy({ where: { criterionCode: code }, transaction });
      if (data.rules.length)
        await RatingRule.bulkCreate(
          data.rules.map((rule, position) => ({
            ...rule,
            id: rule.id || randomUUID(),
            criterionCode: code,
            position,
            lowerBound: normalizeDecimal(rule.lowerBound),
            upperBound: normalizeDecimal(rule.upperBound),
          })),
          { transaction },
        );
      await row.update(
        {
          revision: row.revision + 1,
          timeBasis: data.timeBasis,
          updatedBy: userId,
        },
        { transaction },
      );
      const saved = await RatingCriterion.findByPk(code, {
        include: { model: RatingRule, as: 'rules' },
        transaction,
      });
      return shape(saved);
    }),
};
