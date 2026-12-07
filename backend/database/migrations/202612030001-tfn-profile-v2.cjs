'use strict';
async function upgrade(q, from, to) {
  await q.sequelize.transaction(async (transaction) => {
    await q.sequelize.query(
      'SELECT id FROM weight_model_state WHERE id = 1 FOR UPDATE',
      { transaction },
    );
    await q.sequelize.query(
      `UPDATE weight_models SET method_version = :to, result = NULL, revision = revision + 1, updated_at = UTC_TIMESTAMP() WHERE method_version = :from AND status = 'DRAFT' AND published_at IS NULL AND id NOT IN (SELECT active_model_id FROM weight_model_state WHERE active_model_id IS NOT NULL)`,
      { replacements: { from, to }, transaction },
    );
  });
}
module.exports = {
  up: (q) => upgrade(q, 'buckley-tfn-centroid-v1', 'buckley-tfn-centroid-v2'),
  down: (q) => upgrade(q, 'buckley-tfn-centroid-v2', 'buckley-tfn-centroid-v1'),
};
