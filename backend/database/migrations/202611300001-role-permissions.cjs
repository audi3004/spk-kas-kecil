module.exports = {
  async up(q, S) {
    for (const [name, options] of Object.entries({
      description: { type: S.STRING(500), allowNull: false, defaultValue: '' },
      menu_keys: { type: S.JSON, allowNull: false, defaultValue: [] },
      request_scope: {
        type: S.STRING(3),
        allowNull: false,
        defaultValue: 'OWN',
      },
      can_create_requests: {
        type: S.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      active: { type: S.BOOLEAN, allowNull: false, defaultValue: true },
      revision: { type: S.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    }))
      await q.addColumn('roles', name, options);
    const { defaults } = require('../../src/config/permissions');
    for (const code of ['ADMINISTRATOR', 'KEUANGAN', 'PEMOHON']) {
      const a = defaults(code);
      await q.bulkUpdate(
        'roles',
        {
          menu_keys: JSON.stringify(a.menuKeys),
          request_scope: a.requestScope,
          can_create_requests: a.canCreateRequests,
        },
        { code },
      );
    }
  },
  async down(q) {
    for (const name of [
      'revision',
      'active',
      'can_create_requests',
      'request_scope',
      'menu_keys',
      'description',
    ])
      await q.removeColumn('roles', name);
  },
};
