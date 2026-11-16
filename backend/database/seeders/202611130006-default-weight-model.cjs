'use strict';
const { DEFAULT_PRESET } = require('../../src/domain/defaultWeightModel');
const {
  METHOD,
  selectedCriteria,
  calculate,
} = require('../../src/domain/fuzzyAhp');
const presetId = '1ca1fc50-b921-4e1f-a5ec-9d6c8a2bca4e';
module.exports = {
  async up(q) {
    if (process.env.NODE_ENV === 'production')
      throw new Error('Model contoh hanya untuk development atau test.');
    await q.sequelize.transaction(async (transaction) => {
      const [states] = await q.sequelize.query(
        'SELECT id,next_version FROM weight_model_state WHERE id=1 FOR UPDATE',
        { transaction },
      );
      if (!states.length)
        throw new Error('Jalankan migration model bobot terlebih dahulu.');
      const [existing] = await q.sequelize.query(
        'SELECT id FROM weight_models WHERE id=:id OR name=:name LIMIT 1',
        {
          replacements: { id: presetId, name: DEFAULT_PRESET.name },
          transaction,
        },
      );
      if (existing.length) return;
      const result = calculate(
        DEFAULT_PRESET.criteriaCodes,
        DEFAULT_PRESET.answers,
      );
      if (!result.consistency.consistent)
        throw new Error('Contoh awal tidak konsisten.');
      const now = new Date();
      await q.bulkInsert(
        'weight_models',
        [
          {
            id: presetId,
            version: states[0].next_version,
            name: DEFAULT_PRESET.name,
            status: 'DRAFT',
            revision: 0,
            method_version: METHOD.id,
            criteria: JSON.stringify(
              selectedCriteria(DEFAULT_PRESET.criteriaCodes),
            ),
            answers: JSON.stringify(DEFAULT_PRESET.answers),
            result: JSON.stringify(result),
            parent_id: null,
            published_at: null,
            activated_at: null,
            deactivated_at: null,
            created_by: null,
            updated_by: null,
            created_at: now,
            updated_at: now,
          },
        ],
        { transaction },
      );
      await q.bulkUpdate(
        'weight_model_state',
        { next_version: states[0].next_version + 1 },
        { id: 1 },
        { transaction },
      );
    });
  },
  async down() {
    throw new Error(
      'Gunakan Hapus Draft pada aplikasi; model yang pernah aktif tidak dihapus otomatis.',
    );
  },
};
