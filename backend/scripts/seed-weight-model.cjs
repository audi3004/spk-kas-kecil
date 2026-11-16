const { runSeeders } = require('./run-seeders.cjs');
runSeeders(['202611130006-default-weight-model.cjs']).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
