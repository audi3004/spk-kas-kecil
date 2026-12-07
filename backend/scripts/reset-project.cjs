const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { db } = require('../src/models');
const env = require('../src/config/env');
const { DEFAULT_PRESET } = require('../src/domain/defaultWeightModel');
const clearedTables = [
  'priority_batches',
  'request_events',
  'requests',
  'refresh_sessions',
  'transaction_types',
  'divisions',
  'rating_rules',
  'rating_criteria',
  'importance_levels',
];
const expectedTables = [
  ...clearedTables,
  'users',
  'roles',
  'weight_models',
  'weight_model_state',
  'sequelizemeta',
  'sequelizedata',
];
const quote = (name) => db.getQueryInterface().quoteIdentifier(name);
async function main() {
  const execute = process.argv.includes('--execute');
  if (
    env.NODE_ENV === 'production' ||
    env.DB_NAME !== 'prikas_db' ||
    !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST)
  )
    throw new Error(
      'Reset dibatasi untuk database lokal prikas_db non-production.',
    );
  await db.transaction(async (transaction) => {
    const query = (sql, replacements = {}) =>
      db.query(sql, { transaction, replacements });
    const [inventory] = await query('SHOW TABLES');
    const tables = inventory.map((row) => Object.values(row)[0]).sort();
    assert.deepEqual(
      tables,
      [...expectedTables].sort(),
      'Ada perubahan tabel. Tinjau ulang cakupan reset.',
    );
    await query('SELECT * FROM weight_model_state FOR UPDATE');
    const rows = {};
    for (const table of tables)
      [rows[table]] = await query(`SELECT * FROM ${quote(table)} FOR UPDATE`);
    const admins = rows.users.filter(
      (row) => row.role_code === 'ADMINISTRATOR',
    );
    if (!admins.some((row) => row.username === 'Superadmin' && row.active))
      throw new Error('Superadmin aktif harus tersedia.');
    const simulations = rows.weight_models.filter(
      (row) =>
        row.name === DEFAULT_PRESET.name ||
        row.id === '1ca1fc50-b921-4e1f-a5ec-9d6c8a2bca4e',
    );
    if (simulations.length !== 1 || simulations[0].parent_id)
      throw new Error(
        'Harus ada satu model simulasi tanpa parent; reset dibatalkan.',
      );
    const model = simulations[0];
    const adminIds = admins.map((row) => row.id);
    console.log(
      JSON.stringify(
        {
          database: env.DB_NAME,
          execute,
          before: Object.fromEntries(tables.map((t) => [t, rows[t].length])),
          preservedAdministrators: admins.map((row) => row.username),
          preservedModel: {
            id: model.id,
            name: model.name,
            status: model.status,
            method: model.method_version,
          },
        },
        null,
        2,
      ),
    );
    if (!execute) return;
    // Snapshot SQL memakai representasi hex agar tipe JSON, nominal dan teks tetap utuh.
    const dump = [
      '-- PRIKAS: cadangan privat sebelum reset; jangan commit ke git.',
      'SET NAMES utf8mb4;',
      "SET time_zone = '+00:00';",
      'SET FOREIGN_KEY_CHECKS=0;',
    ];
    for (const table of tables) {
      const [ddl] = await query(`SHOW CREATE TABLE ${quote(table)}`);
      dump.push(
        `DROP TABLE IF EXISTS ${quote(table)};`,
        Object.values(ddl[0])[1] + ';',
      );
      const [columns] = await query(`SHOW COLUMNS FROM ${quote(table)}`);
      const names = columns.map((c) => c.Field);
      const [encoded] = await query(
        `SELECT ${names.map((c) => `HEX(CAST(${quote(c)} AS BINARY)) AS ${quote(c)}`).join(',')} FROM ${quote(table)}`,
      );
      assert.equal(encoded.length, rows[table].length);
      for (const row of encoded)
        dump.push(
          `INSERT INTO ${quote(table)} (${names.map(quote).join(',')}) VALUES (${names.map((c) => (row[c] === null ? 'NULL' : `UNHEX('${row[c]}')`)).join(',')});`,
        );
    }
    dump.push('SET FOREIGN_KEY_CHECKS=1;');
    const backupDir = path.resolve(__dirname, '../../backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const backupPath = path.join(
      backupDir,
      `prikas-before-reset-${new Date().toISOString().replace(/[:.]/g, '-')}.sql`,
    );
    const contents = dump.join('\n') + '\n';
    fs.writeFileSync(backupPath, contents, { flag: 'wx', mode: 0o600 });
    assert.equal(fs.readFileSync(backupPath, 'utf8'), contents);
    console.log('Backup:', backupPath);
    console.log('SHA256:', createHash('sha256').update(contents).digest('hex'));
    for (const table of clearedTables)
      await query(`DELETE FROM ${quote(table)}`);
    await query('UPDATE weight_model_state SET active_model_id = NULL');
    // Lepaskan relasi parent model yang akan dibuang, tanpa mengubah model simulasi.
    await query('UPDATE weight_models SET parent_id = NULL WHERE id <> :id', {
      id: model.id,
    });
    await query('DELETE FROM weight_models WHERE id <> :id', { id: model.id });
    await query(
      'UPDATE weight_models SET created_by = NULL WHERE created_by NOT IN (:admins)',
      { admins: adminIds },
    );
    await query(
      'UPDATE weight_models SET updated_by = NULL WHERE updated_by NOT IN (:admins)',
      { admins: adminIds },
    );
    await query('DELETE FROM users WHERE role_code <> :role', {
      role: 'ADMINISTRATOR',
    });
    await query('DELETE FROM roles WHERE code <> :role', {
      role: 'ADMINISTRATOR',
    });
    await query(
      'UPDATE weight_model_state SET active_model_id = :active, next_version = :next WHERE id = 1',
      {
        active: model.status === 'ACTIVE' ? model.id : null,
        next: Math.max(
          rows.weight_model_state[0].next_version,
          model.version + 1,
        ),
      },
    );
    for (const table of clearedTables) {
      const [count] = await query(
        `SELECT COUNT(*) AS total FROM ${quote(table)}`,
      );
      assert.equal(Number(count[0].total), 0, table);
    }
    const [remainingAdmins] = await query('SELECT * FROM users');
    assert.deepEqual(
      remainingAdmins.sort((a, b) => a.id.localeCompare(b.id)),
      admins.sort((a, b) => a.id.localeCompare(b.id)),
      'Data administrator berubah.',
    );
    const [remainingModels] = await query('SELECT * FROM weight_models');
    assert.equal(remainingModels.length, 1);
    for (const key of [
      'criteria',
      'answers',
      'result',
      'status',
      'method_version',
      'version',
    ])
      assert.deepEqual(
        remainingModels[0][key],
        model[key],
        `Model simulasi berubah: ${key}`,
      );
    for (const table of ['sequelizemeta', 'sequelizedata']) {
      const [metadata] = await query(`SELECT * FROM ${quote(table)}`);
      assert.deepEqual(metadata, rows[table]);
    }
    console.log(
      'Validasi lolos: data proyek kosong; administrator, bobot simulasi dan metadata migration tetap tersimpan.',
    );
  });
  console.log(
    execute
      ? 'Reset selesai. Semua sesi login dicabut; login kembali.'
      : 'Pratinjau selesai. Tidak ada data yang diubah.',
  );
}
main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => db.close());
