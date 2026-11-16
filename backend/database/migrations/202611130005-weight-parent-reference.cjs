'use strict';
module.exports = {
  async up(q) {
    await q.addConstraint('weight_models', {
      fields: ['parent_id'],
      type: 'foreign key',
      name: 'weight_models_parent_fk',
      references: { table: 'weight_models', field: 'id' },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    });
  },
  async down(q) {
    await q.removeConstraint('weight_models', 'weight_models_parent_fk');
  },
};
