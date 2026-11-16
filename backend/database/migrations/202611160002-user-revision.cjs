'use strict';
module.exports = {
  async up(q, S) {
    await q.addColumn('users', 'revision', {
      type: S.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    });
  },
  async down(q) {
    await q.removeColumn('users', 'revision');
  },
};
