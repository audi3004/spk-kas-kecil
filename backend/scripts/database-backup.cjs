const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
async function backupDatabase(query, tables, rows, quote) {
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
  return backupPath;
}
module.exports = { backupDatabase };
