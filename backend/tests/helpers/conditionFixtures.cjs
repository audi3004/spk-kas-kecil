const { randomUUID } = require('node:crypto');
const { RatingRule } = require('../../src/models');
async function createConditionFixtures(
  impacts = ['Kegiatan tertunda karena alat belum tersedia.'],
  substitutes = ['Tidak tersedia pengganti yang layak.'],
) {
  const ids = [],
    mapping = {};
  for (const [criterionCode, labels] of [
    ['C3', impacts],
    ['C5', substitutes],
  ]) {
    for (const [position, label] of labels.entries()) {
      const id = randomUUID();
      await RatingRule.create({
        id,
        criterionCode,
        label,
        score: [1, 3, 5][position % 3],
        description: 'Kondisi fixture pengujian',
        active: true,
        position: 100 + position,
      });
      ids.push(id);
      mapping[label] = id;
    }
  }
  return {
    id: (label) => mapping[label],
    impactRuleId: ids[0],
    substituteRuleId: mapping[substitutes[0]],
    cleanup: () => RatingRule.destroy({ where: { id: ids } }),
  };
}
module.exports = { createConditionFixtures };
