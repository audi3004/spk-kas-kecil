# API Kriteria & Bobot Fuzzy AHP

Semua endpoint `/api/v1/weight-models` khusus ADMINISTRATOR aktif, menggunakan JWT Bearer dan sesi aktif. Pemohon/Keuangan ditolak 403, belum login 401. Model dan bobot tidak bisa disisipkan melalui body manual.

| Method | Path relatif    | Fungsi                                                                  |
| ------ | --------------- | ----------------------------------------------------------------------- |
| GET    | /options        | Katalog lima kriteria, skala crisp/TFN dan profil metode                |
| GET    | /               | Daftar model dan metadata pagination                                    |
| GET    | /active         | Model aktif dengan snapshot hasil; null jika tidak ada                  |
| POST   | /               | Membuat draft model                                                     |
| GET    | /:id            | Detail snapshot kriteria, jawaban, pasangan dan hasil                   |
| PUT    | /:id            | Menyimpan kuesioner draft, menghapus hasil yang sudah kedaluwarsa       |
| POST   | /:id/calculate  | Menghitung dan menyimpan hasil draft                                    |
| POST   | /:id/activate   | Memvalidasi ulang dan mengaktifkan model, menonaktifkan yang sebelumnya |
| POST   | /:id/deactivate | Menonaktifkan model aktif                                               |
| POST   | /:id/clone      | Membuat versi draft baru dari snapshot jawaban/kriteria model           |

Daftar query: page (default 1), pageSize (default 20, maksimal 100), sort (version/name/createdAt, default version), direction (ASC/DESC, default DESC), search (nama), status (DRAFT/ACTIVE/INACTIVE). Respons `{data,meta}`; detail `{data}`. DELETE hanya untuk draft yang belum pernah aktif; model historis tidak dapat dihapus.

POST buat: `{name,criteriaCodes?}`. Kode unik C1-C5, minimal dua, maksimal lima; default lima kriteria. Tidak ada jawaban awal. Server mengalokasikan id dan nomor versi di dalam transaksi.

PUT draft: `{name,criteriaCodes,answers,revision}`. Contoh satu jawaban: `{left:"C1",right:"C2",preferred:"LEFT",intensity:3}`. Pasangan harus urutan kode canonical kiri < kanan, dipilih sistem. Preferred LEFT/RIGHT/EQUAL. EQUAL wajib intensity 1; arah lain intensity integer 2-9. Pasangan ganda/tidak disertakan ditolak; jawaban parsial boleh disimpan. Body tidak boleh berisi result/status/weight/publishedAt. Mengubah kriteria membentuk pasangan sesuai subset dan jawaban lama di luar subset harus dibuang.

Calculate/activate/deactivate memakai `{revision}`. Clone memakai `{name?}` atau object kosong. Revision usang 409 MODEL_CHANGED; model published yang diedit/dihitung ulang ditolak 409 MODEL_IMMUTABLE. Model inactive yang pernah aktif tetap terkunci. Clone menghasilkan nomor versi baru, status DRAFT, parentId ke sumber, salinan jawaban, dan result null.

Semua hasil berasal dari domain/fuzzyAhp.js. Jawaban tidak lengkap 422 QUESTIONS_INCOMPLETE. Hasil tidak konsisten boleh dilihat tetapi aktivasi ditolak 422 MODEL_INCONSISTENT. Ambang CR <=0.10 dengan toleransi 1e-12; perhitungan tidak konvergen ditolak. API activate selalu menghitung ulang dari input tersimpan, tidak mempercayai hasil yang dikirim browser. Profil metode yang tidak didukung ditolak.

Hasil mencakup method/criteria, crispMatrix/fuzzyMatrix, consistency (lambdaMax,ci,ri,cr,eigenvector,residual,consistent), geometricMeans/geometricTotals, serta weights (fuzzy,centroid,weight) dan total. Snapshot hasil model yang pernah aktif tidak berubah ketika model baru aktif. Aktivasi ulang model lama mempertahankan hasilnya. Bobot untuk kriteria yang tidak disertakan tidak dibuat.

Maksimal satu model aktif dijaga pointer singleton dan row lock di transaksi. Alokasi versi memakai lock yang sama. Membaca active menggunakan satu query join sehingga pointer dan status berasal dari snapshot database yang sama. Identitas pembuat/pengubah berasal dari sesi server. publishedAt menyimpan aktivasi pertama; activatedAt/deactivatedAt menyimpan perubahan status terakhir; createdAt/updatedAt disimpan UTC.

Migration `202611130004-weight-models.cjs` membuat weight_models dan weight_model_state. Jalankan `npm run migrate`; contoh model awal disediakan melalui `npm run seed:weight-model`, tetap berstatus DRAFT dan tidak mengganti model aktif. Profil, skala, rumus dan referensi lengkap ada di fuzzy-ahp-method.md. Snapshot rating/data verifikasi/tanggal batch untuk peringkat belum termasuk fitur pembobotan ini.

## Verifikasi

Tes murni meliputi semua sama penting (0.2 untuk lima kriteria), contoh manual dua kriteria, pembalikan TFN/crisp, matriks transitive 9:3:1, siklus tidak konsisten, pasangan/criteria/value tidak valid, serta larangan body bobot manual. Tes HTTP MariaDB meliputi simpan parsial, hitung, revisi, aktivasi pergantian satu model, nonaktif/reactivate, clone, immutability saat aktif maupun nonaktif, penolakan model tidak konsisten dan izin semua endpoint. Seluruh model dan state uji berada pada transaksi rollback, sehingga model pengguna tidak diganti permanen. Uji beban kontensi simultan multi-proses belum dilakukan.

## Contoh default dan penghapusan draft

Options menyertakan `defaultPreset` (name, description, criteriaCodes dan answers) untuk mengisi contoh melalui UI. Lima kriteria berasal dari brief; tidak ada jawaban/bobot default di brief. Contoh simulasi menggunakan rasio relatif C1=2,C2=4,C3=4,C4=1,C5=2 untuk membentuk sepuluh jawaban Saaty 1/2/4 dan kebalikannya. Rasio tersebut bukan persentase bobot; hasil dihitung Buckley/centroid dan CR=0. Dapat disunting dan tidak auto-aktif.

DELETE `/api/v1/weight-models/:id` memerlukan body `{revision}`. Respon 204 jika berhasil; 404 jika hilang; 422 jika revision/body tidak valid; 409 MODEL_CHANGED untuk revisi usang; 409 DRAFT_DELETE_ONLY jika bukan draft atau pernah aktif; 409 MODEL_HAS_DERIVATIVES jika masih memiliki turunan. Semua pemeriksaan dan delete berada di transaksi dengan lock state lalu row model. Foreign key parent_id RESTRICT melindungi race clone/delete; konflik referensi dipetakan ke 409 MODEL_REFERENCE_CONFLICT. Nomor versi yang terhapus tidak dipakai ulang.

Migration tambahan `202611130005-weight-parent-reference.cjs` melindungi parent_id. Seeder `202611130006-default-weight-model.cjs` hanya menambah model jika ID/nama contoh belum ada, mempertahankan model lama dan active_model_id. Rerun tidak mengubah data. Test integrasi mencakup draft leaf, revisi usang, draft yang dirujuk, hapus turunan dahulu, 404 sesudah hapus, penolakan published baik aktif/nonaktif, dan izin DELETE.

### Skala TFN v2

Jalankan `npm run migrate` untuk memperbarui Draft yang belum pernah aktif ke `buckley-tfn-centroid-v2` sesuai tabel proyek (3 Desember 2026). Jawaban tetap disimpan; hasil Draft harus dihitung ulang. Model yang pernah aktif dan snapshot prioritas tetap memakai hasil historisnya. Untuk memakai tabel baru pada model lama: Versi Draft Baru -> Hitung -> Aktifkan. Profil lama tidak dapat dipakai menghitung prioritas baru.
