const { DataTypes } = require('sequelize');
const db = require('../config/database');
const options = { timestamps: true, underscored: true };
const Role = db.define(
  'Role',
  {
    code: { type: DataTypes.STRING(32), primaryKey: true },
    name: { type: DataTypes.STRING(80), allowNull: false },
    description: {
      type: DataTypes.STRING(500),
      allowNull: false,
      defaultValue: '',
    },
    menuKeys: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
    approvalStage: {
      type: DataTypes.STRING(8),
      allowNull: false,
      defaultValue: 'NONE',
    },
    requestScope: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'OWN',
    },
    canCreateRequests: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    revision: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
  },
  { ...options, tableName: 'roles' },
);
const User = db.define(
  'User',
  {
    id: { type: DataTypes.UUID, primaryKey: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    username: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    revision: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    email: { type: DataTypes.STRING(190), allowNull: true, unique: true },
    passwordHash: { type: DataTypes.STRING(100), allowNull: false },
    roleCode: { type: DataTypes.STRING(32), allowNull: false },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { ...options, tableName: 'users' },
);
const Session = db.define(
  'Session',
  {
    id: { type: DataTypes.UUID, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    tokenHash: { type: DataTypes.STRING(64), allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    revokedAt: DataTypes.DATE,
  },
  { ...options, tableName: 'refresh_sessions' },
);
User.belongsTo(Role, { foreignKey: 'roleCode' });
Session.belongsTo(User, { foreignKey: 'userId' });
const Division = db.define(
  'Division',
  {
    id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
    code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    description: { type: DataTypes.STRING(500), allowNull: true },
  },
  { ...options, tableName: 'divisions' },
);
const ImportanceLevel = db.define(
  'ImportanceLevel',
  {
    score: {
      type: DataTypes.TINYINT.UNSIGNED,
      primaryKey: true,
      allowNull: false,
    },
    name: { type: DataTypes.STRING(80), allowNull: false },
    description: { type: DataTypes.STRING(500), allowNull: false },
  },
  { timestamps: false, tableName: 'importance_levels' },
);
const TransactionType = db.define(
  'TransactionType',
  {
    id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
    code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
    divisionId: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING(190), allowNull: false },
    example: { type: DataTypes.STRING(500), allowNull: true },
    importanceScore: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
  },
  { ...options, tableName: 'transaction_types' },
);
TransactionType.belongsTo(Division, {
  as: 'division',
  foreignKey: 'divisionId',
  onDelete: 'RESTRICT',
  onUpdate: 'CASCADE',
});
TransactionType.belongsTo(ImportanceLevel, {
  as: 'importanceLevel',
  foreignKey: 'importanceScore',
  targetKey: 'score',
  onDelete: 'RESTRICT',
  onUpdate: 'RESTRICT',
});
const RatingCriterion = db.define(
  'RatingCriterion',
  {
    code: { type: DataTypes.STRING(2), primaryKey: true, allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    kind: { type: DataTypes.STRING(16), allowNull: false },
    timeBasis: DataTypes.STRING(24),
    revision: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    updatedBy: DataTypes.UUID,
  },
  { ...options, tableName: 'rating_criteria' },
);
const RatingRule = db.define(
  'RatingRule',
  {
    id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
    criterionCode: { type: DataTypes.STRING(2), allowNull: false },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    label: { type: DataTypes.STRING(120), allowNull: false },
    description: DataTypes.STRING(500),
    score: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
    lowerBound: DataTypes.DECIMAL(18, 2),
    upperBound: DataTypes.DECIMAL(18, 2),
    position: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  },
  { ...options, tableName: 'rating_rules' },
);
RatingCriterion.hasMany(RatingRule, {
  as: 'rules',
  foreignKey: 'criterionCode',
  onDelete: 'CASCADE',
});
RatingRule.belongsTo(RatingCriterion, { foreignKey: 'criterionCode' });
const WeightModel = db.define(
  'WeightModel',
  {
    id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
    version: {
      type: DataTypes.INTEGER.UNSIGNED,
      unique: true,
      allowNull: false,
    },
    name: { type: DataTypes.STRING(120), allowNull: false },
    status: {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'DRAFT',
    },
    revision: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    methodVersion: { type: DataTypes.STRING(80), allowNull: false },
    criteria: { type: DataTypes.JSON, allowNull: false },
    answers: { type: DataTypes.JSON, allowNull: false },
    result: DataTypes.JSON,
    parentId: DataTypes.UUID,
    publishedAt: DataTypes.DATE,
    activatedAt: DataTypes.DATE,
    deactivatedAt: DataTypes.DATE,
    createdBy: DataTypes.UUID,
    updatedBy: DataTypes.UUID,
  },
  { ...options, tableName: 'weight_models' },
);
const WeightModelState = db.define(
  'WeightModelState',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    nextVersion: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    activeModelId: DataTypes.UUID,
  },
  { timestamps: false, underscored: true, tableName: 'weight_model_state' },
);
WeightModel.belongsTo(WeightModel, {
  as: 'parent',
  foreignKey: 'parentId',
  onDelete: 'RESTRICT',
  onUpdate: 'CASCADE',
});
WeightModelState.belongsTo(WeightModel, {
  as: 'activeModel',
  foreignKey: 'activeModelId',
  onDelete: 'RESTRICT',
});
const Request = db.define(
  'Request',
  {
    id: { type: DataTypes.UUID, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    divisionId: { type: DataTypes.UUID, allowNull: false },
    transactionTypeId: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING(190), allowNull: false },
    activity: { type: DataTypes.STRING(500), allowNull: false },
    amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    neededDate: { type: DataTypes.DATEONLY, allowNull: false },
    impact: { type: DataTypes.TEXT, allowNull: false },
    substitute: { type: DataTypes.TEXT, allowNull: false },
    status: {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'DRAFT',
    },
    revision: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    impactRuleId: DataTypes.UUID,
    substituteRuleId: DataTypes.UUID,
    impactSelection: DataTypes.JSON,
    substituteSelection: DataTypes.JSON,
    submittedAt: DataTypes.DATE,
  },
  { ...options, tableName: 'requests' },
);
for (const [model, as, foreignKey] of [
  [User, 'applicant', 'userId'],
  [Division, 'division', 'divisionId'],
  [TransactionType, 'transactionType', 'transactionTypeId'],
])
  Request.belongsTo(model, {
    as,
    foreignKey,
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
const RequestEvent = db.define(
  'RequestEvent',
  {
    id: { type: DataTypes.UUID, primaryKey: true },
    requestId: { type: DataTypes.UUID, allowNull: false },
    actorId: { type: DataTypes.UUID, allowNull: false },
    actorName: { type: DataTypes.STRING(120), allowNull: false },
    actorRole: { type: DataTypes.STRING(32), allowNull: false },
    action: { type: DataTypes.STRING(32), allowNull: false },
    fromStatus: { type: DataTypes.STRING(16), allowNull: false },
    toStatus: { type: DataTypes.STRING(16), allowNull: false },
    revision: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    note: { type: DataTypes.TEXT, allowNull: false },
    snapshot: { type: DataTypes.JSON, allowNull: false },
    createdAt: { type: DataTypes.DATE, allowNull: false },
  },
  { tableName: 'request_events', timestamps: false, underscored: true },
);
Request.hasMany(RequestEvent, {
  as: 'history',
  foreignKey: 'requestId',
  onDelete: 'RESTRICT',
  onUpdate: 'CASCADE',
});
RequestEvent.belongsTo(User, {
  foreignKey: 'actorId',
  onDelete: 'RESTRICT',
  onUpdate: 'CASCADE',
});
const PriorityBatch = db.define(
  'PriorityBatch',
  {
    id: { type: DataTypes.UUID, primaryKey: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    referenceDate: { type: DataTypes.DATEONLY, allowNull: false },
    overduePolicy: { type: DataTypes.STRING(16), allowNull: false },
    modelId: { type: DataTypes.UUID, allowNull: false },
    modelVersion: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    candidateCount: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    rankedCount: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    excludedCount: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    totalAmount: { type: DataTypes.STRING(40), allowNull: false },
    createdBy: { type: DataTypes.UUID, allowNull: false },
    createdByName: { type: DataTypes.STRING(120), allowNull: false },
    snapshot: { type: DataTypes.JSON, allowNull: false },
    createdAt: { type: DataTypes.DATE, allowNull: false },
  },
  { tableName: 'priority_batches', timestamps: false, underscored: true },
);
module.exports = {
  PriorityBatch,
  RequestEvent,
  Request,
  db,
  Role,
  User,
  Session,
  Division,
  ImportanceLevel,
  TransactionType,
  RatingCriterion,
  RatingRule,
  WeightModel,
  WeightModelState,
};
