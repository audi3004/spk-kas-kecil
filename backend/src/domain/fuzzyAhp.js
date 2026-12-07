const CRITERIA = [
  {
    code: 'C1',
    name: 'Kepentingan Jenis Transaksi',
    description: 'Kepentingan kebutuhan berdasarkan master jenis transaksi.',
  },
  {
    code: 'C2',
    name: 'Urgensi',
    description: 'Urgensi kebutuhan menurut dasar waktu yang ditetapkan.',
  },
  {
    code: 'C3',
    name: 'Dampak Penundaan',
    description: 'Dampak faktual apabila kebutuhan ditunda.',
  },
  {
    code: 'C4',
    name: 'Nominal Pengajuan',
    description: 'Nominal kebutuhan sesuai aturan rating yang ditetapkan.',
  },
  {
    code: 'C5',
    name: 'Ketiadaan Pengganti Sementara yang Layak',
    description: 'Ketiadaan pengganti sementara yang layak.',
  },
];
const SCALE = [
  [1, 'Sama penting', [1, 1, 1]],
  [2, 'Antara sama dan sedikit lebih penting', [1, 2, 4]],
  [3, 'Sedikit lebih penting', [1, 3, 5]],
  [4, 'Nilai antara skala 3 dan 5', [2, 4, 6]],
  [5, 'Lebih penting secara kuat', [3, 5, 7]],
  [6, 'Nilai antara skala 5 dan 7', [4, 6, 8]],
  [7, 'Sangat lebih penting', [5, 7, 9]],
  [8, 'Nilai antara skala 7 dan 9', [6, 8, 10]],
  [9, 'Memiliki kepentingan ekstrem', [7, 9, 11]],
].map(([value, label, tfn]) => ({ value, label, tfn }));
const METHOD = {
  id: 'buckley-tfn-centroid-v2',
  name: 'Buckley geometric mean / centroid',
  threshold: 0.1,
  tolerance: 1e-12,
  ri: { 2: 0, 3: 0.58, 4: 0.9, 5: 1.12 },
  scale: SCALE,
  sources: [
    'https://www.sciencedirect.com/science/article/pii/0165011485900909',
    'https://www.mdpi.com/2071-1050/12/15/6131',
    'https://www.mdpi.com/2227-7390/12/6/828',
  ],
};
class FuzzyAhpError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
const fail = (code, message) => {
  throw new FuzzyAhpError(code, message);
};
function selectedCriteria(codes) {
  if (
    !Array.isArray(codes) ||
    codes.length < 2 ||
    codes.length > 5 ||
    new Set(codes).size !== codes.length ||
    codes.some((code) => !CRITERIA.some((c) => c.code === code))
  )
    fail('INVALID_CRITERIA', 'Pilih 2-5 kriteria unik yang tersedia.');
  return CRITERIA.filter((c) => codes.includes(c.code)).map((c) => ({ ...c }));
}
function questions(codes) {
  const criteria = selectedCriteria(codes);
  const pairs = [];
  for (let i = 0; i < criteria.length; i++)
    for (let j = i + 1; j < criteria.length; j++)
      pairs.push({ left: criteria[i].code, right: criteria[j].code });
  return pairs;
}
function validateAnswers(codes, answers, complete = false) {
  const pairs = questions(codes);
  const allowed = new Set(pairs.map((p) => p.left + ':' + p.right));
  const seen = new Set();
  if (!Array.isArray(answers))
    fail('INVALID_ANSWERS', 'Jawaban harus berupa daftar.');
  for (const answer of answers) {
    const key = answer.left + ':' + answer.right;
    if (!allowed.has(key) || seen.has(key))
      fail(
        'INVALID_PAIR',
        'Pasangan tidak valid, berulang, atau memakai kriteria yang tidak disertakan.',
      );
    seen.add(key);
    if (
      !['LEFT', 'RIGHT', 'EQUAL'].includes(answer.preferred) ||
      !Number.isInteger(answer.intensity) ||
      answer.intensity < 1 ||
      answer.intensity > 9 ||
      (answer.preferred === 'EQUAL'
        ? answer.intensity !== 1
        : answer.intensity === 1)
    )
      fail(
        'INVALID_COMPARISON',
        'Pilih arah dan tingkat kepentingan 1-9 yang sesuai.',
      );
  }
  if (complete && seen.size !== pairs.length)
    fail(
      'QUESTIONS_INCOMPLETE',
      'Lengkapi seluruh ' +
        pairs.length +
        ' pasangan. Masih ada ' +
        (pairs.length - seen.size) +
        ' jawaban yang belum diisi.',
    );
  return pairs;
}
function consistency(matrix) {
  const n = matrix.length;
  let vector = Array(n).fill(1 / n),
    converged = false;
  const multiply = (v) =>
    matrix.map((row) => row.reduce((s, a, j) => s + a * v[j], 0));
  for (let k = 0; k < 10000; k++) {
    const product = multiply(vector);
    const sum = product.reduce((s, v) => s + v, 0);
    const next = product.map((v) => v / sum);
    const diff = next.reduce((s, v, i) => s + Math.abs(v - vector[i]), 0);
    vector = next;
    if (diff < 1e-13) {
      converged = true;
      break;
    }
  }
  const product = multiply(vector);
  const lambdaMax = product.reduce((s, v, i) => s + v / vector[i], 0) / n;
  const residual = Math.max(
    ...product.map((v, i) => Math.abs(v - lambdaMax * vector[i])),
  );
  if (!converged || !Number.isFinite(lambdaMax) || residual > 1e-9)
    fail(
      'CALCULATION_NOT_CONVERGED',
      'Perhitungan eigen tidak konvergen. Periksa perbandingan.',
    );
  const ci = Math.max(0, (lambdaMax - n) / (n - 1));
  const ri = METHOD.ri[n];
  const cr = ri ? ci / ri : 0;
  return {
    lambdaMax,
    ci,
    ri,
    cr,
    threshold: METHOD.threshold,
    consistent: cr <= METHOD.threshold + METHOD.tolerance,
    eigenvector: vector,
    residual,
  };
}
function calculate(codes, answers) {
  validateAnswers(codes, answers, true);
  const criteria = selectedCriteria(codes),
    n = criteria.length;
  const index = new Map(criteria.map((c, i) => [c.code, i]));
  const crisp = Array.from({ length: n }, () => Array(n).fill(1));
  const fuzzy = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => [1, 1, 1]),
  );
  for (const answer of answers) {
    const i = index.get(answer.left),
      j = index.get(answer.right),
      value = answer.intensity;
    const forward = SCALE[value - 1].tfn.slice();
    const inverse = [1 / forward[2], 1 / forward[1], 1 / forward[0]];
    crisp[i][j] = answer.preferred === 'RIGHT' ? 1 / value : value;
    crisp[j][i] = 1 / crisp[i][j];
    fuzzy[i][j] = answer.preferred === 'RIGHT' ? inverse : forward;
    fuzzy[j][i] = answer.preferred === 'RIGHT' ? forward : inverse;
  }
  const means = fuzzy.map((row) =>
    [0, 1, 2].map((component) =>
      Math.exp(row.reduce((sum, tfn) => sum + Math.log(tfn[component]), 0) / n),
    ),
  );
  const totals = [0, 1, 2].map((k) => means.reduce((sum, r) => sum + r[k], 0));
  const weights = means.map((r) => [
    r[0] / totals[2],
    r[1] / totals[1],
    r[2] / totals[0],
  ]);
  const centroids = weights.map((w) => (w[0] + w[1] + w[2]) / 3);
  const sum = centroids.reduce((s, d) => s + d, 0);
  const normalized = centroids.map((d) => d / sum);
  if (
    normalized.some((w) => !Number.isFinite(w) || w <= 0) ||
    Math.abs(normalized.reduce((s, w) => s + w, 0) - 1) > 1e-12
  )
    fail('INVALID_RESULT', 'Bobot hasil perhitungan tidak valid.');
  return {
    method: JSON.parse(JSON.stringify(METHOD)),
    criteria,
    crispMatrix: crisp,
    fuzzyMatrix: fuzzy,
    consistency: consistency(crisp),
    geometricMeans: means,
    geometricTotals: totals,
    weights: criteria.map((criterion, i) => ({
      ...criterion,
      fuzzy: weights[i],
      centroid: centroids[i],
      weight: normalized[i],
    })),
    total: normalized.reduce((s, w) => s + w, 0),
  };
}
module.exports = {
  CRITERIA,
  SCALE,
  METHOD,
  FuzzyAhpError,
  selectedCriteria,
  questions,
  validateAnswers,
  calculate,
};
