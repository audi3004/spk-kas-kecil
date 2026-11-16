const { CRITERIA, questions } = require('./fuzzyAhp');
// Tidak ada jawaban/bobot default dalam brief. Ini usulan awal simulasi sesuai arahan pemilik proyek.
const priorities = { C1: 2, C2: 4, C3: 4, C4: 1, C5: 2 };
function defaultAnswers(codes = CRITERIA.map((c) => c.code)) {
  return questions(codes).map((pair) => {
    const left = priorities[pair.left],
      right = priorities[pair.right];
    return {
      ...pair,
      preferred: left === right ? 'EQUAL' : left > right ? 'LEFT' : 'RIGHT',
      intensity:
        left === right ? 1 : Math.max(left, right) / Math.min(left, right),
    };
  });
}
const DEFAULT_PRESET = {
  name: 'Model Awal PRIKAS (Simulasi)',
  description:
    'Contoh awal: Urgensi dan Dampak diutamakan, disusul Kepentingan Jenis Transaksi dan Ketiadaan Pengganti, lalu Nominal. Tinjau sebelum aktivasi; bukan kebijakan final.',
  criteriaCodes: CRITERIA.map((c) => c.code),
  answers: defaultAnswers(),
};
module.exports = { DEFAULT_PRESET, defaultAnswers };
