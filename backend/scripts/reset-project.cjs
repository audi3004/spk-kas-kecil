const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const bcrypt = require('bcrypt');
const { db, Role, User, WeightModel } = require('../src/models');
const env = require('../src/config/env');
const { DEFAULT_PRESET } = require('../src/domain/defaultWeightModel');
const {
  METHOD,
  selectedCriteria,
  calculate,
} = require('../src/domain/fuzzyAhp');
const { defaults } = require('../src/config/permissions');
const { backupDatabase } = require('./database-backup.cjs');
const clearedTables = [
  'priority_batches',
  'request_events',
  'requests',
  'refresh_sessions',
];
const masterTables = [
  'roles',
  'users',
  'divisions',
  'importance_levels',
  'transaction_types',
  'rating_criteria',
  'rating_rules',
];
const expectedTables = [
  ...clearedTables,
  ...masterTables,
  'weight_models',
  'weight_model_state',
  'sequelizemeta',
  'sequelizedata',
];
const quote = (name) => db.getQueryInterface().quoteIdentifier(name);
const stable = (rows) => rows.map((row) => JSON.stringify(row)).sort();
function restoreStatements(filename) {
  const backupDir = path.resolve(__dirname, '../../backups');
  const resolved = path.resolve(backupDir, filename);
  if (path.dirname(resolved) !== backupDir || !resolved.endsWith('.sql'))
    throw new Error('Cadangan harus berupa file SQL di folder backups.');
  const lines = fs.readFileSync(resolved, 'utf8').split(/\r?\n/);
  const statements = [];
  for (const table of masterTables) {
    for (const line of lines.filter((value) =>
      value.startsWith(`INSERT INTO ${quote(table)} `),
    )) {
      // Hanya INSERT hex/NULL buatan utilitas backup. DDL dan data transaksi tidak dieksekusi.
      const match = line.match(
        /^INSERT INTO `[a-z_]+` \((`[a-z_]+`(?:,`[a-z_]+`)*)\) VALUES \(((?:UNHEX\('[0-9A-F]*'\)|NULL)(?:,(?:UNHEX\('[0-9A-F]*'\)|NULL))*)\);$/,
      );
      if (!match) throw new Error('Format INSERT cadangan tidak didukung.');
      const firstColumn = match[1].split(',')[0];
      statements.push(
        line.slice(0, -1) +
          ` ON DUPLICATE KEY UPDATE ${firstColumn} = ${firstColumn}`,
      );
    }
  }
  if (!statements.length) throw new Error('Cadangan tidak berisi master.');
  return statements;
}
async function main() {
  const execute = process.argv.includes('--execute');
  const provision = process.argv.includes('--provision-users');
  const restoreArg = process.argv.find((arg) =>
    arg.startsWith('--restore-masters='),
  );
  const restore = restoreArg
    ? restoreStatements(restoreArg.slice('--restore-masters='.length))
    : [];
  if (
    env.NODE_ENV === 'production' ||
    env.DB_NAME !== 'prikas_db' ||
    !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST)
  )
    throw new Error(
      'Reset dibatasi untuk database lokal prikas_db non-production.',
    );
  const newAccounts = [];
  await db.transaction(async (transaction) => {
    const query = (sql, replacements = {}) =>
      db.query(sql, { transaction, replacements });
    const [inventory] = await query('SHOW TABLES');
    const tables = inventory.map((row) => Object.values(row)[0]).sort();
    assert.deepEqual(
      tables,
      [...expectedTables].sort(),
      'Ada perubahan tabel; tinjau cakupan reset.',
    );
    await query('SELECT * FROM weight_model_state FOR UPDATE');
    const rows = {};
    for (const table of tables)
      [rows[table]] = await query(`SELECT * FROM ${quote(table)} FOR UPDATE`);
    if (
      !rows.users.some(
        (row) =>
          row.username === 'Superadmin' &&
          row.role_code === 'ADMINISTRATOR' &&
          row.active,
      )
    )
      throw new Error('Superadmin aktif harus tersedia.');
    console.log(
      JSON.stringify(
        {
          database: env.DB_NAME,
          execute,
          before: Object.fromEntries(
            tables.map((table) => [table, rows[table].length]),
          ),
          preserved: masterTables,
          restoredMasterRows: restore.length,
          provisionUsers: provision,
          defaultMethod: METHOD.id,
          defaultStatus: 'DRAFT',
        },
        null,
        2,
      ),
    );
    if (!execute) return;
    await backupDatabase(query, tables, rows, quote);
    for (const statement of restore) await query(statement);
    // Hak akses lama dipulihkan apa adanya; tambahkan role standar hanya bila belum ada.
    if (provision) {
      for (const [code, name] of [
        ['ADMINISTRATOR', 'Administrator'],
        ['KEUANGAN', 'Keuangan'],
        ['PEMOHON', 'Pemohon'],
      ]) {
        await Role.findOrCreate({
          where: { code },
          defaults: { code, name, ...defaults(code) },
          transaction,
        });
      }
      const [divisions] = await query(
        'SELECT id, name FROM divisions ORDER BY name',
      );
      const [roles] = await query(
        'SELECT code, name FROM roles WHERE active = 1 ORDER BY code',
      );
      const password = 'PrikasUser123!';
      const hash = await bcrypt.hash(password, 12);
      const ensureAccount = async (username, name, roleCode) => {
        const [user, created] = await User.findOrCreate({
          where: { username },
          defaults: {
            id: randomUUID(),
            username,
            name,
            roleCode,
            passwordHash: hash,
            active: true,
          },
          transaction,
        });
        if (user.roleCode !== roleCode || !user.active)
          throw new Error(
            `Username ${username} sudah digunakan akun dengan role/status berbeda.`,
          );
        if (created)
          newAccounts.push({ username, name, role: roleCode, password });
      };
      for (const role of roles) {
        if (role.code === 'ADMINISTRATOR' || role.code === 'PEMOHON') continue;
        await ensureAccount(role.code.toLowerCase(), role.name, role.code);
      }
      for (const division of divisions) {
        const slug = division.name
          .normalize('NFKD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '');
        if (!slug || slug.length > 42)
          throw new Error('Nama divisi perlu username manual.');
        await ensureAccount(
          'pemohon_' + slug,
          'Pemohon ' + division.name,
          'PEMOHON',
        );
      }
    }
    const preserved = {};
    for (const table of masterTables)
      [preserved[table]] = await query(`SELECT * FROM ${quote(table)}`);
    for (const table of clearedTables)
      await query(`DELETE FROM ${quote(table)}`);
    await query('UPDATE weight_model_state SET active_model_id = NULL');
    await query('UPDATE weight_models SET parent_id = NULL');
    await query('DELETE FROM weight_models');
    const result = calculate(
      DEFAULT_PRESET.criteriaCodes,
      DEFAULT_PRESET.answers,
    );
    assert.equal(result.consistency.consistent, true);
    const state = rows.weight_model_state[0];
    assert.ok(state, 'State model belum tersedia.');
    const version = Math.max(
      state.next_version,
      ...rows.weight_models.map((model) => model.version + 1),
    );
    await WeightModel.create(
      {
        id: '1ca1fc50-b921-4e1f-a5ec-9d6c8a2bca4e',
        version,
        name: DEFAULT_PRESET.name,
        status: 'DRAFT',
        revision: 0,
        methodVersion: METHOD.id,
        criteria: selectedCriteria(DEFAULT_PRESET.criteriaCodes),
        answers: DEFAULT_PRESET.answers,
        result,
        parentId: null,
        publishedAt: null,
        activatedAt: null,
        deactivatedAt: null,
        createdBy: null,
        updatedBy: null,
      },
      { transaction },
    );
    await query('UPDATE weight_model_state SET next_version=:next WHERE id=1', {
      next: version + 1,
    });
    for (const table of clearedTables) {
      const [count] = await query(
        `SELECT COUNT(*) AS total FROM ${quote(table)}`,
      );
      assert.equal(Number(count[0].total), 0, table);
    }
    for (const table of masterTables) {
      const [after] = await query(`SELECT * FROM ${quote(table)}`);
      assert.deepEqual(
        stable(after),
        stable(preserved[table]),
        `Master berubah saat reset: ${table}`,
      );
      for (const original of rows[table])
        assert.ok(
          after.some(
            (value) => JSON.stringify(value) === JSON.stringify(original),
          ),
          `Master sebelumnya tertimpa: ${table}`,
        );
    }
    for (const table of ['sequelizemeta', 'sequelizedata']) {
      const [after] = await query(`SELECT * FROM ${quote(table)}`);
      assert.deepEqual(stable(after), stable(rows[table]));
    }
    const models = await WeightModel.findAll({ transaction });
    assert.equal(models.length, 1);
    assert.deepEqual(models[0].answers, DEFAULT_PRESET.answers);
    assert.equal(models[0].methodVersion, METHOD.id);
    if (newAccounts.length) {
      const credentialsPath = path.resolve(
        __dirname,
        '../../backups',
        `prikas-new-accounts-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
      );
      fs.writeFileSync(
        credentialsPath,
        JSON.stringify(newAccounts, null, 2) + '\n',
        { flag: 'wx', mode: 0o600 },
      );
      console.log(
        'Kredensial akun baru (berlaku setelah commit):',
        credentialsPath,
      );
    }
    console.log(
      'Validasi lolos: transaksi kosong, semua master/akun dipertahankan, bobot default TFN v2 Draft.',
    );
  });
  console.log(
    execute
      ? 'Reset selesai. Login kembali; bobot default perlu ditinjau dan diaktifkan.'
      : 'Pratinjau selesai; tidak ada data diubah.',
  );
  if (execute)
    console.log(
      'Akun baru:',
      JSON.stringify(
        newAccounts.map(({ username, role }) => ({ username, role })),
      ),
    );
}
main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => db.close());
