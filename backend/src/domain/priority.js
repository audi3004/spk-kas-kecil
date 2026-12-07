const { AppError } = require('../utils/errors');
const { cents } = require('./priorityMoney');
const METHOD_ID = 'PRIKAS-WEIGHTED-RATING-1';
const days = (end, start) =>
  Math.round(
    (Date.parse(end + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) /
      86400000,
  );
const scoreValid = (v) => Number.isInteger(v) && v >= 1 && v <= 5;
function rangeRule(criterion, value) {
  const n = cents(value);
  const matches = (criterion?.rules || []).filter(
    (r) =>
      r.active !== false &&
      r.lowerBound !== null &&
      n >= cents(r.lowerBound) &&
      (r.upperBound === null || n < cents(r.upperBound)),
  );
  return matches.length === 1 ? matches[0] : null;
}
function rankCandidates({
  candidates,
  weights,
  criteria,
  referenceDate,
  overduePolicy,
}) {
  const ranked = [],
    excluded = [];
  for (const item of candidates) {
    const reasons = [],
      facts = item.request,
      verify = item.verification;
    const overdue = days(facts.neededDate, referenceDate) < 0;
    if (
      !verify ||
      verify.snapshot?.performedAs !== 'CHECKER' ||
      verify.revision !== facts.revision
    )
      reasons.push(
        'Belum ada verifikasi Checker yang sesuai revisi data terbaru.',
      );
    if (facts.transactionType.divisionId !== facts.divisionId)
      reasons.push('Jenis transaksi tidak sesuai bagian pengajuan.');
    if (overdue && overduePolicy === 'EXCLUDE')
      reasons.push('Tanggal kebutuhan sudah lewat dari tanggal acuan.');
    const ratings = [];
    for (const criterion of weights) {
      const code = criterion.code;
      let rating, label, source, value;
      if (code === 'C1') {
        rating = facts.transactionType.importanceScore;
        label = facts.transactionType.name;
        source = 'MASTER_TRANSACTION_TYPE';
        value = facts.transactionType.importanceScore;
      }
      if (code === 'C3' || code === 'C5') {
        const key = code === 'C3' ? 'impactSelection' : 'substituteSelection',
          selected = facts[key];
        rating = selected?.score;
        label = selected?.label;
        source = 'CHECKER_SNAPSHOT';
        value = selected || null;
        if (
          selected?.criterionCode !== code ||
          ![
            'id',
            'criterionCode',
            'label',
            'description',
            'score',
            'criterionRevision',
          ].every(
            (field) => verify?.snapshot?.[key]?.[field] === selected?.[field],
          )
        )
          rating = undefined;
      }
      if (code === 'C2' || code === 'C4') {
        const setting = criteria.find((c) => c.code === code);
        value =
          code === 'C4'
            ? facts.amount
            : setting.timeBasis === 'WAITING_DAYS'
              ? days(referenceDate, facts.submittedDate)
              : Math.max(0, days(facts.neededDate, referenceDate));
        source = code === 'C4' ? 'AMOUNT_RULE' : setting.timeBasis;
        const rule =
          code !== 'C4' && (!Number.isFinite(value) || value < 0)
            ? null
            : rangeRule(setting, String(value));
        rating = rule?.score;
        label = rule?.label;
      }
      if (!scoreValid(rating)) {
        reasons.push(
          'Rating ' +
            code +
            ' tidak tersedia atau tidak cocok dengan aturan/verifikasi.',
        );
        continue;
      }
      ratings.push({
        code,
        name: criterion.name,
        weight: criterion.weight,
        rating,
        normalized: rating / 5,
        contribution: (criterion.weight * rating) / 5,
        label,
        source,
        value,
      });
    }
    const base = {
      request: facts,
      verification: verify
        ? {
            actorId: verify.actorId,
            actorName: verify.actorName,
            revision: verify.revision,
            createdAt: verify.createdAt,
          }
        : null,
      overdue,
      ratings,
    };
    if (reasons.length) {
      excluded.push({ ...base, reasons: [...new Set(reasons)] });
      continue;
    }
    const score = ratings.reduce((n, r) => n + r.contribution, 0);
    ranked.push({ ...base, score, scoreKey: Math.round(score * 1e12) });
  }
  ranked.sort(
    (a, b) =>
      b.scoreKey - a.scoreKey ||
      a.request.neededDate.localeCompare(b.request.neededDate) ||
      String(a.request.submittedAt || a.request.createdAt).localeCompare(
        String(b.request.submittedAt || b.request.createdAt),
      ) ||
      a.request.id.localeCompare(b.request.id),
  );
  ranked.forEach((row, index) => {
    row.rank =
      index && row.scoreKey === ranked[index - 1].scoreKey
        ? ranked[index - 1].rank
        : index + 1;
  });
  return { methodId: METHOD_ID, ranked, excluded };
}
function validateSettings(weights, criteria) {
  for (const w of weights.filter((w) => ['C2', 'C4'].includes(w.code))) {
    const c = criteria.find((c) => c.code === w.code);
    if (
      !c ||
      !c.rules.some((r) => r.active !== false) ||
      (w.code === 'C2' && !['NEED_DATE', 'WAITING_DAYS'].includes(c.timeBasis))
    )
      throw new AppError(
        409,
        'PRIORITY_CONFIGURATION_INCOMPLETE',
        'Lengkapi aturan rating ' + w.code + ' sebelum menghitung prioritas.',
      );
  }
}
module.exports = {
  METHOD_ID,
  days,
  rangeRule,
  rankCandidates,
  validateSettings,
};
