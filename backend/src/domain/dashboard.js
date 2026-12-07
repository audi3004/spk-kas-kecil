const { statuses } = require('./requestWorkflow');
const pendingStatuses = ['SUBMITTED', 'UNDER_REVIEW', 'RETURNED', 'VERIFIED'];
function calendar(now) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const today = parts.year + '-' + parts.month + '-' + parts.day;
  const months = Array.from({ length: 6 }, (_, i) =>
    new Date(Date.UTC(Number(parts.year), Number(parts.month) - 6 + i, 1))
      .toISOString()
      .slice(0, 7),
  );
  return {
    today,
    months,
    trendStart: new Date(months[0] + '-01T00:00:00+07:00'),
    trendEnd: new Date(
      Date.UTC(Number(parts.year), Number(parts.month), 1, -7),
    ),
  };
}
function addMoney(values) {
  const total = values.reduce((sum, value) => {
    const [whole, decimal = ''] = String(value || '0').split('.');
    return sum + BigInt(whole) * 100n + BigInt(decimal.padEnd(2, '0'));
  }, 0n);
  return String(total / 100n) + '.' + String(total % 100n).padStart(2, '0');
}
function statusSummary(rows) {
  return statuses.map((status) => {
    const row = rows.find((r) => r.status === status);
    return {
      status,
      count: Number(row?.count || 0),
      amount: addMoney([row?.amount]),
    };
  });
}
module.exports = { pendingStatuses, calendar, addMoney, statusSummary };
