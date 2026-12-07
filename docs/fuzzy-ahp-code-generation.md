# Dokumentasi code generation bobot kriteria Fuzzy AHP PRIKAS

Dokumen ini menjelaskan alur implementasi yang sudah berjalan di proyek: jawaban perbandingan kuesioner menjadi bobot akhir. Potongan diambil dari source aplikasi, dikelompokkan per langkah agar dapat dipakai sebagai dokumentasi implementasi atau acuan pengambilan screenshot kode di editor.

Profil metode: **buckley-tfn-centroid-v2**, yaitu geometric mean Buckley, triangular fuzzy numbers (TFN), defuzzifikasi centroid dan normalisasi. Potongan kode merupakan implementasi proyek; pemilihan tabel TFN/RI tidak diklaim sebagai satu-satunya varian Fuzzy AHP.

Satu model berisi satu kumpulan jawaban kuesioner. Jika kelima kriteria dipakai, ada 10 pertanyaan pasangan. Aplikasi saat ini tidak menggabungkan jawaban beberapa responden/ahli dengan agregasi kelompok. Model berbeda merupakan versi/pengaturan terpisah, bukan otomatis responden berbeda.

## Peta file utama

| File                                                                             | Tanggung jawab                                                                      |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [WeightModels.jsx](../frontend/src/features/weights/WeightModels.jsx)            | Membangun isian pasangan, menyusun jawaban dan memanggil API                        |
| [weightModel.js](../backend/src/validators/weightModel.js)                       | Validasi struktur body API                                                          |
| [weightModelController.js](../backend/src/controllers/weightModelController.js)  | Meneruskan request ke service                                                       |
| [weightModelService.js](../backend/src/services/weightModelService.js)           | Memuat model/jawaban tersimpan, menjalankan perhitungan, menyimpan dan mengaktifkan |
| [fuzzyAhp.js](../backend/src/domain/fuzzyAhp.js)                                 | Logika matematika murni; tidak mengakses database/HTTP                              |
| [weightModelRepository.js](../backend/src/repositories/weightModelRepository.js) | Transaksi, pembacaan dan penulisan Sequelize                                        |
| [WeightResults.jsx](../frontend/src/features/weights/WeightResults.jsx)          | Tabel bobot, matriks, CR dan rincian hitungan                                       |

## Alur singkat

```mermaid
flowchart TD
    A[Memilih kriteria] --> B[Membentuk pasangan unik]
    B --> C[Mengisi arah dan intensitas]
    C --> D[Simpan jawaban ke model draft]
    D --> E[Backend memuat jawaban tersimpan]
    E --> F[Validasi seluruh pasangan lengkap]
    F --> G[Matriks crisp dan matriks TFN]
    G --> H[Geometric mean setiap baris]
    H --> I[Bobot fuzzy dari invers total]
    I --> J[Centroid dan normalisasi]
    G --> K[Pemeriksaan konsistensi crisp]
    J --> L[Simpan hasil beserta CR]
    K --> L
    L --> M{CR memenuhi ambang?}
    M -->|Ya| N[Model dapat diaktifkan]
    M -->|Tidak| O[Perbaiki jawaban draft]
    O --> C
```

Pada kode aktual, pemeriksaan konsistensi dipanggil saat membentuk objek hasil di akhir `calculate()`. Perhitungan bobot tetap dapat menghasilkan keluaran yang CR-nya tidak konsisten; larangan diterapkan ketika aktivasi. Diagram menunjukkan hubungan data, bukan eksekusi paralel.

## Langkah 1 - Memilih kriteria dan membentuk pasangan pertanyaan

Kriteria tersedia: C1 Kepentingan Jenis Transaksi, C2 Urgensi, C3 Dampak Penundaan, C4 Nominal Pengajuan, dan C5 Ketiadaan Pengganti Sementara yang Layak. Model dapat menyertakan 2-5 kriteria unik.

`selectedCriteria()` memvalidasi pilihan dan menjaga urutan mengikuti katalog. `questions()` membentuk pasangan dengan `i < j`, sehingga tidak ada diagonal atau pertanyaan balik ganda. Jumlah pertanyaan adalah `n * (n - 1) / 2`; untuk n=5 hasilnya 10.

Sumber: [fuzzyAhp.js](../backend/src/domain/fuzzyAhp.js), baris 61-79.

```js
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
```

Contoh pasangan untuk lima kriteria: C1:C2, C1:C3, C1:C4, C1:C5, C2:C3, C2:C4, C2:C5, C3:C4, C3:C5, C4:C5. Pilihan "kriteria kanan lebih penting" dicatat pada `preferred`, tanpa membalik `left`/`right`.

## Langkah 2 - Merekam arah dan intensitas jawaban

Setiap jawaban menyimpan `left`, `right`, `preferred` dan `intensity`:

| Field           | Isi                                                       |
| --------------- | --------------------------------------------------------- |
| left / right    | Kode kriteria pada pasangan yang ditanyakan               |
| preferred=LEFT  | Kriteria kiri lebih penting                               |
| preferred=RIGHT | Kriteria kanan lebih penting                              |
| preferred=EQUAL | Kedua kriteria sama penting                               |
| intensity       | Bilangan bulat 1-9; EQUAL wajib 1, LEFT/RIGHT memakai 2-9 |

Saat memilih EQUAL, frontend mengisi intensity=1. Jika pengguna beralih dari EQUAL ke salah satu arah, intensity=1 dihapus agar pengguna memilih tingkat yang benar.

Sumber: [WeightModels.jsx](../frontend/src/features/weights/WeightModels.jsx), baris 181-202.

```jsx
function answer(pair, key, value) {
  setDraft((d) => {
    const previous = d.answers[pair.key] || {
      left: pair.left,
      right: pair.right,
      preferred: null,
      intensity: null,
    };
    const next = { ...previous, [key]: value };
    if (key === 'preferred') {
      next.intensity =
        value === 'EQUAL'
          ? 1
          : previous.intensity === 1
            ? null
            : previous.intensity;
    }
    return { ...d, answers: { ...d.answers, [pair.key]: next } };
  });
  setDirty(true);
  setError('');
}
```

Contoh representasi satu jawaban, bukan bobot akhir:

```json
{ "left": "C1", "right": "C2", "preferred": "LEFT", "intensity": 3 }
```

Artinya C1 dinilai lebih penting daripada C2 dengan intensitas crisp 3. Nilai balik tidak diinput pengguna; backend membentuknya secara resiprokal.

## Langkah 3 - Mengubah isian menjadi array dan menyimpan jawaban

Frontend menyusun array jawaban dari pasangan pertanyaan lalu mengirim PUT `/api/v1/weight-models/:id`. Pasangan yang belum dijawab dapat belum dimasukkan saat menyimpan draft. Jika arah sudah dipilih, intensitas harus diisi. `revision` dipakai untuk mendeteksi perubahan bersamaan, bukan sebagai komponen rumus.

Sumber: [WeightModels.jsx](../frontend/src/features/weights/WeightModels.jsx), baris 208-232.

```jsx
const answers = [];
for (const pair of questionRows) {
  const value = draft.answers[pair.key];
  if (!value?.preferred) continue;
  if (!value.intensity)
    throw new Error(
      'Pilih tingkat kepentingan untuk ' +
        pair.left +
        ' dan ' +
        pair.right +
        '.',
    );
  answers.push({
    left: pair.left,
    right: pair.right,
    preferred: value.preferred,
    intensity: value.intensity,
  });
}
const { data } = await api.put('/weight-models/' + model.id, {
  name: draft.name,
  criteriaCodes: draft.criteriaCodes,
  answers,
  revision: model.revision,
});
```

Service menyimpan jawaban pada `weight_models.answers` (JSON) dan kriteria pada `weight_models.criteria`. Setiap penyimpanan perubahan mengosongkan `result`, sehingga hasil perhitungan lama tidak dipakai untuk jawaban baru.

Sumber: [weightModelService.js](../backend/src/services/weightModelService.js), baris 193-214.

```js
save: run((id, data, userId) =>
  repo.transaction(async (transaction) => {
    const row = requireRow(await repo.get(id, transaction, true));
    checkRevision(row, data.revision);
    editable(row);
    currentMethod(row);
    validateAnswers(data.criteriaCodes, data.answers);
    await repo.update(
      row,
      {
        name: data.name,
        criteria: selectedCriteria(data.criteriaCodes),
        answers: data.answers,
        result: null,
        revision: row.revision + 1,
        updatedBy: userId,
      },
      transaction,
    );
    return dto(row);
  }),
),
```

## Langkah 4 - Memvalidasi isi dan kelengkapan pasangan

Validasi struktur request juga ada di [weightModel.js](../backend/src/validators/weightModel.js): kode C1-C5, arah yang diizinkan, intensitas integer 1-9, dan field tambahan ditolak. Di domain, validasi berikut memeriksa pasangan yang tepat, pasangan ganda, aturan EQUAL, serta kelengkapan.

`complete=false` memperbolehkan draft parsial. Saat menghitung, `calculate()` memanggil `validateAnswers(codes, answers, true)`, sehingga seluruh pasangan harus lengkap. Inisialisasi matriks dengan angka 1 tidak membuat jawaban kosong dianggap otomatis sama penting.

Sumber: [fuzzyAhp.js](../backend/src/domain/fuzzyAhp.js), baris 80-118.

```js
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
```

## Langkah 5 - Memuat jawaban tersimpan dan memanggil mesin hitung

Tombol Simpan & Hitung Bobot memanggil `persist()` terlebih dahulu bila ada perubahan, kemudian POST `/api/v1/weight-models/:id/calculate` dengan body `{ "revision": ... }`. Bobot tidak dikirim dari browser.

Controller meneruskan ID, revisi dan identitas sesi ke service. Service mengunci model dalam transaksi, memeriksa revisi, status draft dan versi metode, lalu memanggil fungsi matematika menggunakan `row.answers` yang sudah tersimpan.

Sumber: [weightModelService.js](../backend/src/services/weightModelService.js), baris 215-229.

```js
calculate: run((id, revision, userId) =>
  repo.transaction(async (transaction) => {
    const row = requireRow(await repo.get(id, transaction, true));
    checkRevision(row, revision);
    editable(row);
    currentMethod(row);
    const result = calculate(codes(row), row.answers);
    await repo.update(
      row,
      { result, revision: row.revision + 1, updatedBy: userId },
      transaction,
    );
    return dto(row);
  }),
),
```

Baris inti penghubung hasil kuesioner ke mesin pembobotan adalah:

```js
const result = calculate(codes(row), row.answers);
```

`codes(row)` mengambil kode dari snapshot kriteria model. Hasil lengkap disimpan pada `weight_models.result` (JSON). Repository melakukan `row.update(data, { transaction })`; tidak ada persentase bobot manual pada proses ini.

## Langkah 6 - Menentukan skala crisp ke triangular fuzzy number

TFN mempunyai tiga komponen: lower (l), middle (m), upper (u). Implementasi PRIKAS menggunakan tabel berikut. Indeks `value - 1` menghubungkan intensitas 1-9 dengan baris skala.

Sumber: [fuzzyAhp.js](../backend/src/domain/fuzzyAhp.js), baris 28-38.

```js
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
```

Skala crisp 1 adalah identitas TFN `(1,1,1)`. Sebagai contoh, intensitas 3 dipetakan menjadi `(1,3,5)`, sedangkan nilai baliknya `(1/5,1/3,1)`. Tabel ini merupakan profil operasional proyek; gunakan versi metode baru jika metodologi/tabel perlu diganti.

## Langkah 7 - Membentuk matriks crisp dan matriks fuzzy resiprokal

Matriks crisp dipakai untuk pemeriksaan konsistensi. Matriks fuzzy dipakai untuk pembobotan Buckley. Diagonal keduanya bernilai identitas.

Untuk LEFT dengan intensitas s: `a[i][j]=s` dan `a[j][i]=1/s`. Untuk RIGHT, arahnya dibalik. Jika TFN maju `(l,m,u)`, TFN balik wajib `(1/u,1/m,1/l)`.

Sumber: [fuzzyAhp.js](../backend/src/domain/fuzzyAhp.js), baris 160-179.

```js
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
```

Contoh C1 terhadap C2 dengan LEFT dan intensitas 3:

```text
Matriks crisp = [[1, 3], [1/3, 1]]
Matriks fuzzy = [[(1,1,1), (1,3,5)], [(1/5,1/3,1), (1,1,1)]]
```

## Langkah 8 - Menghitung geometric mean setiap baris fuzzy

Untuk setiap kriteria i, geometric mean dihitung terpisah untuk l, m dan u:

```text
r_i = ((product l_ij)^(1/n), (product m_ij)^(1/n), (product u_ij)^(1/n))
```

Kode menggunakan bentuk ekuivalen `exp(sum(log(x))/n)` untuk masing-masing komponen. `means[i]` adalah TFN geometric mean kriteria ke-i.

Sumber: [fuzzyAhp.js](../backend/src/domain/fuzzyAhp.js), baris 180-184.

```js
const means = fuzzy.map((row) =>
  [0, 1, 2].map((component) =>
    Math.exp(row.reduce((sum, tfn) => sum + Math.log(tfn[component]), 0) / n),
  ),
);
```

## Langkah 9 - Menjumlahkan geometric mean dan memperoleh bobot fuzzy

Jumlah semua geometric mean menghasilkan `(L,M,U)`. Invers total adalah `(1/U,1/M,1/L)`. Karena itu bobot fuzzy setiap kriteria dihitung dengan:

```text
w_i_tfn = (r_il / U, r_im / M, r_iu / L)
```

Perhatikan pertukaran total U dan L pada batas bawah/atas; komponen l tidak dibagi L.

Sumber: [fuzzyAhp.js](../backend/src/domain/fuzzyAhp.js), baris 185-190.

```js
const totals = [0, 1, 2].map((k) => means.reduce((sum, r) => sum + r[k], 0));
const weights = means.map((r) => [
  r[0] / totals[2],
  r[1] / totals[1],
  r[2] / totals[0],
]);
```

Variabel lokal `weights` pada bagian ini masih berisi bobot fuzzy tiga komponen. Bobot akhir tunggal tersedia setelah tahap centroid dan normalisasi berikutnya.

## Langkah 10 - Defuzzifikasi centroid dan normalisasi bobot akhir

Centroid mengubah tiga komponen menjadi satu angka: `d_i = (w_il + w_im + w_iu)/3`. Bobot akhir `b_i = d_i / sum(d)`.

Pemeriksaan numerik memastikan semua bobot finite/positif dan total berada dalam toleransi 1e-12 terhadap 1. Bobot tidak dibulatkan sebelum disimpan; pembulatan dilakukan ketika ditampilkan.

Sumber: [fuzzyAhp.js](../backend/src/domain/fuzzyAhp.js), baris 191-198.

```js
const centroids = weights.map((w) => (w[0] + w[1] + w[2]) / 3);
const sum = centroids.reduce((s, d) => s + d, 0);
const normalized = centroids.map((d) => d / sum);
if (
  normalized.some((w) => !Number.isFinite(w) || w <= 0) ||
  Math.abs(normalized.reduce((s, w) => s + w, 0) - 1) > 1e-12
)
  fail('INVALID_RESULT', 'Bobot hasil perhitungan tidak valid.');
```

## Langkah 11 - Memeriksa konsistensi matriks crisp

Fungsi ini menggunakan power iteration untuk vektor eigen utama matriks crisp. Setiap iterasi menghitung `A * vector`, lalu menormalkan jumlahnya. Batas iterasi 10000, toleransi selisih L1 1e-13 dan toleransi residu eigen 1e-9.

Setelah konvergen:

```text
lambdaMax = rata-rata ((A * vector)_i / vector_i)
CI = max(0, (lambdaMax - n) / (n - 1))
CR = CI / RI
```

RI di profil: n=2:0; n=3:0.58; n=4:0.90; n=5:1.12. Untuk n=2, kode menetapkan CR=0 melalui cabang RI=0 agar tidak membagi dengan nol. Syarat konsisten ialah `CR <= 0.10 + 1e-12`.

Sumber: [fuzzyAhp.js](../backend/src/domain/fuzzyAhp.js), baris 119-159.

```js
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
```

`consistency.eigenvector` dipakai untuk pemeriksaan CR, sedangkan bobot akhir Fuzzy AHP berasal dari `normalized` pada Langkah 10. Keduanya memiliki fungsi yang berbeda.

## Langkah 12 - Membentuk objek hasil dan menampilkannya

`calculate()` mengembalikan metode, matriks, CR, geometric mean, bobot fuzzy, centroid dan bobot akhir. Properti `weights` pada objek hasil adalah array objek per kriteria, bukan lagi array TFN lokal dari Langkah 9.

Sumber: [fuzzyAhp.js](../backend/src/domain/fuzzyAhp.js), baris 199-215.

```js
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
```

Pemetaan variabel ke hasil:

| Variabel internal  | Field hasil         | Arti                                |
| ------------------ | ------------------- | ----------------------------------- |
| crisp              | crispMatrix         | Matriks perbandingan crisp          |
| fuzzy              | fuzzyMatrix         | Matriks TFN                         |
| means              | geometricMeans      | Geometric mean fuzzy setiap baris   |
| totals             | geometricTotals     | Jumlah komponen geometric mean      |
| weights[i]         | weights[i].fuzzy    | Bobot fuzzy sebelum defuzzifikasi   |
| centroids[i]       | weights[i].centroid | Nilai hasil defuzzifikasi           |
| normalized[i]      | weights[i].weight   | Bobot akhir yang dipakai sistem     |
| consistency(crisp) | consistency         | lambdaMax, CI, RI, CR dan kelayakan |

Frontend [WeightResults.jsx](../frontend/src/features/weights/WeightResults.jsx) menampilkan `result.weights`. Konversi ke persen hanya untuk tampilan:

Sumber: [WeightResults.jsx](../frontend/src/features/weights/WeightResults.jsx), baris 57-67.

```jsx
<Column field="code" header="Kode" />
<Column field="name" header="Kriteria" />
<Column header="Bobot" body={(row) => number(row.weight)} />
<Column
  header="Persentase"
  body={(row) =>
    (row.weight * 100).toLocaleString('id-ID', {
      maximumFractionDigits: 3,
    }) + '%'
  }
/>
```

Tab hasil juga menampilkan matriks crisp, matriks fuzzy dan rincian geometric mean/centroid. `result.total` ditampilkan agar jumlah bobot dapat diperiksa.

## Langkah 13 - Mengaktifkan model yang layak

Simpan hasil perhitungan dan aktifkan model adalah dua tindakan berbeda. Pada aktivasi, backend menghitung ulang dari jawaban tersimpan dan menolak jika CR melebihi ambang. Model konsisten tidak diaktifkan otomatis oleh tombol hitung.

Sumber: [weightModelService.js](../backend/src/services/weightModelService.js), baris 230-248.

```js
activate: run((id, revision, userId) =>
  repo.transaction(async (transaction) => {
    const state = await repo.lockState(transaction);
    if (!state)
      throw new AppError(
        503,
        'MODEL_STATE_UNAVAILABLE',
        'State model belum tersedia.',
      );
    const row = requireRow(await repo.get(id, transaction, true));
    checkRevision(row, revision);
    currentMethod(row);
    const result = calculate(codes(row), row.answers);
    if (!result.consistency.consistent)
      throw new AppError(
        422,
        'MODEL_INCONSISTENT',
        'CR melebihi 0,10. Perbaiki jawaban sebelum mengaktifkan model.',
      );
```

Sesudah pemeriksaan ini, service menonaktifkan model aktif sebelumnya jika ada, menetapkan model baru ACTIVE dan memperbarui `weight_model_state.active_model_id` dalam transaksi yang sama. Hanya satu model aktif digunakan. Model yang pernah aktif tidak dapat diedit langsung; perubahan dilakukan melalui salinan draft agar versi lama tetap terlacak.

Hasil tidak konsisten tetap dapat dibaca untuk memperbaiki kuesioner; `calculate` tidak menolak hanya karena CR tinggi. Namun `activate` menolak dengan kode `MODEL_INCONSISTENT`.

## Contoh numerik yang dijalankan dari mesin aplikasi

Contoh minimal ini menggunakan C1 dan C2 dengan satu jawaban LEFT, intensitas 3. Angkanya dihitung dari fungsi `calculate()` yang sama, bukan data responden/kuesioner pengguna. Tujuannya menunjukkan hubungan input dan hasil langkah demi langkah.

Jalankan dari root proyek:

```powershell
node docs/examples/fuzzy-ahp-example.cjs
```

File contoh: [fuzzy-ahp-example.cjs](examples/fuzzy-ahp-example.cjs). Keluaran lengkap yang telah dihasilkan: [fuzzy-ahp-example-output.json](examples/fuzzy-ahp-example-output.json).

| Kriteria | Geometric mean (l,m,u)                  | Bobot fuzzy (l,m,u)                     | Centroid       | Bobot akhir    | Persen     |
| -------- | --------------------------------------- | --------------------------------------- | -------------- | -------------- | ---------- |
| C1       | (1.000000000, 1.732050808, 2.236067977) | (0.309016994, 0.750000000, 1.545084972) | 0.868033988750 | 0.707005944194 | 70.700594% |
| C2       | (0.447213595, 0.577350269, 1.000000000) | (0.138196601, 0.250000000, 0.690983006) | 0.359726535583 | 0.292994055806 | 29.299406% |

Total bobot dari mesin: `1`. CR: `0`. Status konsisten: `true`.

Batas atas bobot fuzzy C1 pada contoh dapat lebih besar dari 1. Nilai tersebut adalah batas interval sebelum centroid/normalisasi; bobot akhir yang digunakan tetap `weights[].weight`, dengan total mendekati 1.

Untuk contoh lima kriteria yang semuanya dijawab EQUAL/intensity=1, mesin menghasilkan 10 pasangan dan bobot masing-masing 0.2 atau 20%. Ini juga merupakan kasus pengujian, bukan hasil responden perusahaan.

## Pemeriksaan yang sudah tersedia

[Pengujian mesin Fuzzy AHP](../backend/tests/fuzzy-ahp.test.mjs) mencakup: lima kriteria/10 pasangan, pembanding manual dua kriteria, arah RIGHT dan resiprokal TFN, matriks crisp konsisten, siklus tidak konsisten, draft parsial, pasangan ganda/asing, serta validasi schema.

Perintah verifikasi yang digunakan untuk dokumentasi ini:

```powershell
npm run test -w backend -- tests/fuzzy-ahp.test.mjs
```

Sebanyak 17 pengujian terkait mesin Fuzzy AHP lulus. Pembuatan contoh dan dokumentasi tidak mengubah jawaban, bobot, model aktif atau database aplikasi.

## Ringkasan untuk narasi implementasi

Pembentukan bobot kriteria pada PRIKAS diawali dengan pemilihan kriteria dan pembentukan pasangan perbandingan unik. Pengguna menentukan arah kepentingan dan intensitas 1-9 pada setiap pasangan. Setelah jawaban disimpan dan dinyatakan lengkap, backend membentuk matriks crisp resiprokal dan matriks triangular fuzzy number. Geometric mean setiap baris digunakan untuk memperoleh bobot fuzzy melalui perkalian dengan invers jumlah geometric mean. Bobot fuzzy kemudian didefuzzifikasi menggunakan centroid dan dinormalisasi sehingga jumlah bobot mendekati satu. Sistem juga menghitung Consistency Ratio dari matriks crisp. Hasil perhitungan beserta matriks dan metadata metode disimpan pada model; aktivasi hanya diizinkan jika CR memenuhi ambang 0.10. Bobot akhir ini menjadi masukan bagi penilaian prioritas pada modul terpisah.

## Batas penjelasan

- Dokumen ini menjelaskan kode pembobotan, bukan penghitungan skor prioritas atau persetujuan permohonan.
- Rating dampak/pengganti/nominal/waktu merupakan masukan tahap penilaian pengajuan; jawaban kuesioner adalah masukan pembobotan kriteria.
- Belum ada agregasi beberapa responden ahli pada kode ini. Penelitian yang memerlukan agregasi responden membutuhkan rancangan tambahan.
- Profil skala/RI mengikuti kode PRIKAS. Dasar metode yang sudah didokumentasikan tersedia pada [Profil metode](fuzzy-ahp-method.md); jangan menyebut hasil contoh sebagai jawaban responden sebenarnya.

## Perubahan tabel TFN (3 Desember 2026)

Profil v2 memakai tabel dari pemilik proyek. Intensitas kuesioner tetap 1-9; upper TFN skala 8 adalah 10 dan skala 9 adalah 11, tanpa clipping. Rumus Buckley, centroid, normalisasi dan uji CR crisp tetap sama. Draft lama ditingkatkan melalui migration dan cache hasilnya dihapus; jawaban dipertahankan. Hasil model yang pernah aktif dan snapshot prioritas tidak diubah. Gunakan Versi Draft Baru, Hitung, kemudian Aktifkan untuk berpindah dari model historis ke profil ini.
