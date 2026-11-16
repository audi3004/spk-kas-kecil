const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { Sequelize } = require('sequelize');
const configs = require('../database/config.cjs');
async function runSeed(seedName) {
  const environment = process.env.NODE_ENV || 'development';
  if (environment === 'production' || !configs[environment]) {
    throw new Error('Seeder master hanya untuk development atau test.');
  }
  const config = configs[environment];
  const db = new Sequelize(config);
  let executed = false;
  try {
    const query = db.getQueryInterface();
    const tables = (await query.showAllTables()).map((table) =>
      typeof table === 'string' ? table : table.tableName,
    );
    const metaName = config.seederStorageTableName || 'SequelizeData';
    const metaTable = tables.find(
      (name) => name.toLowerCase() === metaName.toLowerCase(),
    );
    if (metaTable) {
      const rows = await query.select(null, metaTable, {
        attributes: ['name'],
        where: { name: seedName },
      });
      executed = rows.length > 0;
    }
  } finally {
    await db.close();
  }
  if (executed) {
    console.log(
      'Seeder ' +
        seedName +
        ' sudah pernah dijalankan. Tidak ada perubahan data.',
    );
    return;
  }
  // Tetap gunakan CLI agar eksekusi pertama dicatat di riwayat seeder Sequelize.
  const cliPackage = require('sequelize-cli/package.json');
  const cliPath = path.resolve(
    path.dirname(require.resolve('sequelize-cli/package.json')),
    cliPackage.bin['sequelize-cli'],
  );
  const result = spawnSync(
    process.execPath,
    [cliPath, 'db:seed', '--seed', seedName, '--env', environment],
    {
      cwd: path.resolve(__dirname, '..'),
      stdio: 'inherit',
      env: process.env,
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error('Eksekusi seeder gagal. Periksa pesan Sequelize di atas.');
}

async function runSeeders(names) {
  for (const name of names) await runSeed(name);
}
module.exports = { runSeeders };
