const { runSeeders } = require('./run-seeders.cjs');
runSeeders(['202611160001-superadmin.cjs']).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
