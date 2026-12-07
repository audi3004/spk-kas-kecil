// Validasi konfigurasi saja; tidak menetapkan kebijakan atau menghitung rating pengajuan.
const decimalPattern = /^(0|[1-9]\d{0,15})(?:\.\d{1,2})?$/;
function cents(value) {
  const [integer, fraction = ''] = value.split('.');
  return BigInt(integer) * 100n + BigInt(fraction.padEnd(2, '0'));
}
function normalizeDecimal(value) {
  if (value === null) return null;
  const [integer, fraction = ''] = value.split('.');
  return integer + '.' + fraction.padEnd(2, '0');
}
function ruleIssues(code, data) {
  const issues = [];
  const add = (path, message) => issues.push({ path, message });
  const range = code === 'C2' || code === 'C4';
  if (code !== 'C2' && data.timeBasis !== null)
    add(['timeBasis'], 'Dasar waktu hanya berlaku untuk C2.');
  if (code === 'C2' && data.rules.length && !data.timeBasis)
    add(['timeBasis'], 'Pilih dasar waktu sebelum menyimpan rentang.');
  const labels = new Set(),
    ids = new Set();
  data.rules.forEach((rule, i) => {
    const key = rule.label.toLocaleLowerCase('id-ID');
    if (labels.has(key))
      add(['rules', i, 'label'], 'Nama kondisi tidak boleh sama.');
    labels.add(key);
    if (rule.id) {
      if (ids.has(rule.id)) add(['rules', i, 'id'], 'ID aturan berulang.');
      ids.add(rule.id);
    }
    if (range && rule.active === false)
      add(['rules', i, 'active'], 'Rentang nominal/waktu harus aktif.');
    if (!range) {
      if (rule.lowerBound !== null || rule.upperBound !== null)
        add(
          ['rules', i, 'lowerBound'],
          'Kriteria kondisi tidak memakai rentang angka.',
        );
      return;
    }
    const valid = (value) =>
      typeof value === 'string' &&
      decimalPattern.test(value) &&
      (code !== 'C2' || /^\d+$/.test(value));
    if (!valid(rule.lowerBound))
      add(
        ['rules', i, 'lowerBound'],
        code === 'C2'
          ? 'Batas hari harus bilangan bulat nonnegatif.'
          : 'Isi rupiah nonnegatif dengan maksimal 2 desimal (pemisah titik).',
      );
    if (rule.upperBound !== null && !valid(rule.upperBound))
      add(['rules', i, 'upperBound'], 'Batas atas tidak valid.');
    if (
      !valid(rule.lowerBound) ||
      (rule.upperBound !== null && !valid(rule.upperBound))
    )
      return;
    if (i === 0 && cents(rule.lowerBound) !== 0n)
      add(['rules', i, 'lowerBound'], 'Rentang pertama harus dimulai dari 0.');
    if (
      rule.upperBound !== null &&
      cents(rule.upperBound) <= cents(rule.lowerBound)
    )
      add(
        ['rules', i, 'upperBound'],
        'Batas atas harus lebih besar dari batas bawah.',
      );
    if (i === data.rules.length - 1 && rule.upperBound !== null)
      add(
        ['rules', i, 'upperBound'],
        'Rentang terakhir harus tanpa batas atas.',
      );
    if (i < data.rules.length - 1) {
      const next = data.rules[i + 1];
      if (rule.upperBound === null)
        add(
          ['rules', i, 'upperBound'],
          'Hanya rentang terakhir yang boleh tanpa batas atas.',
        );
      else if (
        valid(next.lowerBound) &&
        cents(rule.upperBound) !== cents(next.lowerBound)
      )
        add(
          ['rules', i + 1, 'lowerBound'],
          'Batas bawah harus sama dengan batas atas rentang sebelumnya agar tidak tumpang tindih atau terputus.',
        );
    }
  });
  return issues;
}
module.exports = { ruleIssues, normalizeDecimal };
