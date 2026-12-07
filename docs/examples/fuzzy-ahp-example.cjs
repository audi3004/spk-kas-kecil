// Contoh minimal untuk dokumentasi; bukan jawaban responden atau perubahan data aplikasi.
const { calculate } = require('../../backend/src/domain/fuzzyAhp');
const criteriaCodes = ['C1', 'C2'];
const answers = [{ left: 'C1', right: 'C2', preferred: 'LEFT', intensity: 3 }];
const result = calculate(criteriaCodes, answers);
console.log(
  JSON.stringify(
    {
      purpose: 'Contoh uji dokumentasi, bukan hasil kuesioner pengguna',
      criteriaCodes,
      answers,
      result,
    },
    null,
    2,
  ),
);
