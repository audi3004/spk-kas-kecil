const {
  hasMenu,
  canReadAll,
  canCheck,
  canApprove,
  canCreate,
} = require('../config/permissions');
const {
  calendar,
  pendingStatuses,
  statusSummary,
  addMoney,
} = require('../domain/dashboard');
const { AppError } = require('../utils/errors');
function createDashboardService(repo, now = () => new Date()) {
  return {
    async get(user) {
      if (!hasMenu(user, 'dashboard'))
        throw new AppError(403, 'FORBIDDEN', 'Dashboard tidak diizinkan.');
      const generatedAt = now(),
        dates = calendar(generatedAt);
      const readable = hasMenu(user, 'requests') || hasMenu(user, 'approvals');
      const all = readable && canReadAll(user);
      const taskStatuses = canCheck(user)
        ? ['SUBMITTED', 'UNDER_REVIEW']
        : canApprove(user)
          ? ['VERIFIED']
          : canCreate(user)
            ? ['RETURNED', 'DRAFT']
            : [];
      const taskKind = canCheck(user)
        ? 'CHECKER'
        : canApprove(user)
          ? 'APPROVER'
          : canCreate(user)
            ? 'APPLICANT'
            : 'READ_ONLY';
      return repo.snapshot(async (transaction) => {
        let requests = null;
        if (readable) {
          const raw = await repo.readRequests(
              {
                userId: all ? null : user.id,
                ...dates,
                taskStatuses,
                asOf: generatedAt,
                taskUserId:
                  taskKind === 'APPLICANT' ? user.id : all ? null : user.id,
              },
              transaction,
            ),
            statuses = statusSummary(raw.statuses),
            pending = statuses.filter((s) =>
              pendingStatuses.includes(s.status),
            );
          requests = {
            scope: all ? 'ALL' : 'OWN',
            statuses,
            total: {
              count: statuses.reduce((n, s) => n + s.count, 0),
              amount: addMoney(statuses.map((s) => s.amount)),
            },
            pending: {
              count: pending.reduce((n, s) => n + s.count, 0),
              amount: addMoney(pending.map((s) => s.amount)),
            },
            submitted: {
              count: statuses
                .filter((s) => s.status !== 'DRAFT')
                .reduce((n, s) => n + s.count, 0),
              amount: addMoney(
                statuses
                  .filter((s) => s.status !== 'DRAFT')
                  .map((s) => s.amount),
              ),
            },
            deadlines: {
              overdue: Number(raw.deadlines.overdue),
              dueSoon: Number(raw.deadlines.dueSoon),
            },
            due: raw.due,
            tasks: raw.tasks,
            taskKind,
            taskCount: Number(raw.taskCount),
            monthly: dates.months.map((month) => {
              const row = raw.monthly.find((r) => r.month === month);
              return {
                month,
                count: Number(row?.count || 0),
                amount: addMoney([row?.amount]),
              };
            }),
            divisions: raw.divisions.map((row) => ({
              ...row,
              count: Number(row.count),
              pendingCount: Number(row.pendingCount),
            })),
          };
        }
        const readiness = await repo.readiness(
          Object.fromEntries(
            ['weights', 'ratings', 'users', 'roles'].map((key) => [
              key,
              hasMenu(user, key),
            ]),
          ),
          transaction,
        );
        return {
          generatedAt: generatedAt.toISOString(),
          businessDate: dates.today,
          timeZone: 'Asia/Jakarta',
          requests,
          readiness,
        };
      });
    },
  };
}
module.exports = { createDashboardService };
