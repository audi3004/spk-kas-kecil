const env = require('./config/env');
const repo = require('./repositories/authRepository');
const { createAuthService } = require('./services/authService');
const { createApp } = require('./app');
const db = require('./config/database');
const logger = require('./config/logger');
const { createDivisionService } = require('./services/divisionService');
const divisionRepo = require('./repositories/divisionRepository');
const {
  createTransactionTypeService,
} = require('./services/transactionTypeService');
const transactionTypeRepo = require('./repositories/transactionTypeRepository');
const {
  createRatingCriterionService,
} = require('./services/ratingCriterionService');
const ratingCriterionRepo = require('./repositories/ratingCriterionRepository');
const { createWeightModelService } = require('./services/weightModelService');
const weightModelRepo = require('./repositories/weightModelRepository');
const { createUserService } = require('./services/userService');
const userRepo = require('./repositories/userRepository');
const server = createApp({
  priorityService: require('./services/priorityService').createPriorityService(
    require('./repositories/priorityRepository'),
  ),
  dashboardService:
    require('./services/dashboardService').createDashboardService(
      require('./repositories/dashboardRepository'),
    ),
  roleService: require('./services/roleService').createRoleService(
    require('./repositories/roleRepository'),
  ),
  requestService: require('./services/requestService').createRequestService(
    require('./repositories/requestRepository'),
  ),
  userService: createUserService(userRepo),
  weightModelService: createWeightModelService(weightModelRepo),
  ratingCriterionService: createRatingCriterionService(ratingCriterionRepo),
  transactionTypeService: createTransactionTypeService(transactionTypeRepo),
  divisionService: createDivisionService(divisionRepo),
  env,
  service: createAuthService(repo, env),
  ready: () => db.authenticate(),
}).listen(env.PORT, '127.0.0.1', () =>
  logger.info({ port: env.PORT }, 'API siap'),
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () =>
    server.close(async () => {
      await db.close();
      process.exit(0);
    }),
  );
