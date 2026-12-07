const { QueryTypes, Transaction } = require('sequelize');
const { db } = require('../models');
const sqlUtc = (value) => value.toISOString().slice(0, 23).replace('T', ' ');
module.exports = {
  snapshot: (fn) =>
    db.transaction(
      {
        isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
        readOnly: true,
      },
      fn,
    ),
  async readRequests(
    { userId, today, trendStart, trendEnd, taskStatuses, asOf, taskUserId },
    transaction,
  ) {
    const scope = userId ? 'r.user_id=:userId' : '1=1',
      pending =
        "r.status IN ('SUBMITTED','UNDER_REVIEW','RETURNED','VERIFIED')";
    const replacements = {
      userId,
      today,
      trendStart: sqlUtc(trendStart),
      trendEnd: sqlUtc(trendEnd),
      asOf: sqlUtc(asOf),
      taskUserId,
      taskStatuses: taskStatuses.length ? taskStatuses : ['__NONE__'],
    };
    const query = (sql) =>
      db.query(sql, { type: QueryTypes.SELECT, replacements, transaction });
    const statuses = await query(
      `SELECT r.status,COUNT(*) AS count,CAST(SUM(r.amount) AS CHAR) AS amount FROM requests r WHERE ${scope} GROUP BY r.status`,
    );
    const deadlines = (
      await query(
        `SELECT COALESCE(SUM(r.needed_date < :today),0) AS overdue,COALESCE(SUM(r.needed_date BETWEEN :today AND DATE_ADD(:today,INTERVAL 7 DAY)),0) AS dueSoon FROM requests r WHERE ${scope} AND ${pending}`,
      )
    )[0];
    const fields =
      'r.id,r.user_id AS userId,r.name,r.status,CAST(r.amount AS CHAR) AS amount,r.needed_date AS neededDate,r.submitted_at AS submittedAt,r.created_at AS createdAt,u.name AS applicantName,d.name AS divisionName,DATEDIFF(r.needed_date,:today) AS daysUntilNeed,TIMESTAMPDIFF(DAY,COALESCE(r.submitted_at,r.created_at),:asOf) AS waitingDays';
    const joins =
      'FROM requests r JOIN users u ON u.id=r.user_id JOIN divisions d ON d.id=r.division_id';
    const due = await query(
      `SELECT ${fields} ${joins} WHERE ${scope} AND ${pending} AND r.needed_date<=DATE_ADD(:today,INTERVAL 7 DAY) ORDER BY r.needed_date ASC,r.created_at ASC,r.id ASC LIMIT 8`,
    );
    const taskScope = taskUserId ? 'r.user_id=:taskUserId' : scope;
    const taskCount = Number(
      (
        await query(
          `SELECT COUNT(*) AS count FROM requests r WHERE ${taskScope} AND r.status IN (:taskStatuses)`,
        )
      )[0].count,
    );
    const tasks = await query(
      `SELECT ${fields} ${joins} WHERE ${taskScope} AND r.status IN (:taskStatuses) ORDER BY COALESCE(r.submitted_at,r.created_at) ASC,r.id ASC LIMIT 6`,
    );
    const monthly = await query(
      `SELECT DATE_FORMAT(CONVERT_TZ(r.created_at,'+00:00','+07:00'),'%Y-%m') AS month,COUNT(*) AS count,CAST(SUM(r.amount) AS CHAR) AS amount FROM requests r WHERE ${scope} AND r.created_at >= :trendStart AND r.created_at < :trendEnd GROUP BY month ORDER BY month`,
    );
    const divisions = await query(
      `SELECT d.id,d.name,COUNT(*) AS count,CAST(SUM(r.amount) AS CHAR) AS amount,COALESCE(SUM(${pending}),0) AS pendingCount,CAST(COALESCE(SUM(CASE WHEN ${pending} THEN r.amount ELSE 0 END),0) AS CHAR) AS pendingAmount FROM requests r JOIN divisions d ON d.id=r.division_id WHERE ${scope} AND r.status<>'DRAFT' GROUP BY d.id,d.name ORDER BY pendingCount DESC,count DESC,d.name ASC LIMIT 5`,
    );
    return { statuses, deadlines, due, tasks, taskCount, monthly, divisions };
  },
  async readiness(permissions, transaction) {
    const read = (sql) =>
      db.query(sql, { type: QueryTypes.SELECT, transaction });
    const result = {};
    if (permissions.weights) {
      const rows = await read(
        'SELECT m.id,m.name,m.version,m.activated_at AS activatedAt FROM weight_model_state s JOIN weight_models m ON m.id=s.active_model_id WHERE s.id=1',
      );
      result.model = rows[0] || null;
    }
    if (permissions.ratings || permissions.conditions) {
      const codes = permissions.ratings ? "'C2','C3','C4','C5'" : "'C3','C5'";
      result.criteria = await read(
        `SELECT c.code,c.name,COUNT(r.id) AS total,COALESCE(SUM(r.active=1),0) AS activeCount FROM rating_criteria c LEFT JOIN rating_rules r ON r.criterion_code=c.code WHERE c.code IN (${codes}) GROUP BY c.code,c.name ORDER BY c.code`,
      );
    }
    if (permissions.users)
      result.users = (
        await read(
          'SELECT COUNT(*) AS total,COALESCE(SUM(u.active=1 AND r.active=1),0) AS activeCount FROM users u JOIN roles r ON r.code=u.role_code',
        )
      )[0];
    if (permissions.roles)
      result.roles = (
        await read(
          'SELECT COUNT(*) AS total,COALESCE(SUM(active=1),0) AS activeCount FROM roles',
        )
      )[0];
    return result;
  },
};
