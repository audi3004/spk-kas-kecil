const { runSeeders } = require('./run-seeders.cjs');
runSeeders([
  '202611130002-divisions.cjs',
  '202611130003-company-divisions.cjs',
  '202611130004-transaction-types.cjs',
]).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
