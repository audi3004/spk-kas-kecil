# Keputusan teknis ? 11 November 2026

JavaScript, backend CommonJS dan konfigurasi CLI .cjs. Target runtime teruji Node 22.17.0 (jalur LTS 22), npm 11.6.0. Engine-strict diaktifkan; versi langsung dipin dan dependensi transitive dikunci package-lock.json. Metadata resmi npm engines/peerDependencies diperiksa sebelum instalasi; npm ci memverifikasi resolusi tanpa force/legacy-peer-deps.

| Paket                   | Versi           | Pertimbangan kompatibilitas                                       |
| ----------------------- | --------------- | ----------------------------------------------------------------- |
| React / React DOM       | 18.3.1          | Diterima PrimeReact 10.9.9 dan Router 7                           |
| PrimeReact / PrimeIcons | 10.9.9 / 7.0.0  | Baseline styled mode 10, React 17/18/19                           |
| React Router DOM        | 7.18.5          | Node >=20, React >=18                                             |
| Vite / plugin-react     | 6.4.6 / 4.7.0   | Vite 6 menerima Node 22.17; plugin mendukung Vite 4?7             |
| Tailwind / PostCSS      | 3.4.17 / 8.5.32 | Node >=14; konfigurasi v3 dan preflight dimatikan                 |
| Express                 | 5.1.0           | Node >=18, penanganan rejected async handler bawaan               |
| Sequelize / CLI         | 6.37.8 / 6.6.2  | Baseline 6; CLI mendukung migration .cjs                          |
| MariaDB driver          | 3.5.5           | Node >=20, dialect mariadb                                        |
| Zod                     | 4.6.7           | Validasi object/refine/coerce yang dipakai sesuai API v4          |
| Vitest                  | 4.1.12          | Node 20/22/24+, peer Vite 6/7/8                                   |
| Axios                   | 1.21.1          | Request/refresh terpusat                                          |
| ESLint / plugin-react   | 9.39.1 / 7.37.5 | Flat config; mempertahankan major yang diterima peer plugin React |
| concurrently            | 9.2.5           | Node >=18                                                         |

Daftar lengkap termasuk bcrypt, JWT, helmet, CORS, logging, dan formatter ada di package.json masing-masing workspace dan lockfile. Patch keamanan diperiksa dengan npm audit. Tidak ada temuan tinggi/kritis pada lockfile final. Enam temuan moderat tersisa: uuid via Sequelize (fungsi v3/v5/v6 dengan buffer; aplikasi memakai node:crypto.randomUUID, tidak API tersebut), dan rantai glob/minimatch/editorconfig/js-beautify pada development tooling CLI. npm audit fix tanpa force sudah dicoba; temuan tetap ada. Tidak menurunkan Sequelize ke major 3 seperti saran force audit. Tinjau ulang pembaruan upstream sebelum deployment.

Referensi resmi: [PrimeReact v10 theming](https://v10.primereact.org/theming/), [Sequelize v6 MariaDB](https://sequelize.org/docs/v6/other-topics/dialect-specific-things/) serta metadata npm view <paket>@<versi> engines peerDependencies.

Paket query/form/chart opsional belum dipasang karena belum ada server state/form bisnis yang membutuhkan. Context untuk sesi/tampilan. Validasi login HTML di frontend, Zod otoritatif di backend. Tidak ada SQLite, Docker, Redis, workflow bisnis atau mesin Fuzzy AHP.

Refresh lintas tab serentak dapat dianggap reuse dan mengharuskan masuk ulang. Single-flight berlaku dalam satu tab. Tidak memakai grace period yang mengurangi deteksi reuse. Rotasi dan reuse sudah diuji pada MariaDB nyata secara berurutan; uji konkurensi lintas tab tetap belum dilakukan.

Demo hanya environment lokal, minimal 12 karakter dan maksimal 72 byte UTF-8. Seeder menolak production dan wajib opt-in. Tidak ada kata sandi default di source. .env lokal dibuat dengan secret dan password demo acak serta tidak masuk git; Koneksi lokal per 13 November 2026 memakai localhost/prikas_db, root tanpa password sesuai arahan pemilik proyek. Migration, seeder, dan integrasi sesi pada MariaDB nyata sudah lulus.

## Perubahan login - 16 November 2026

Sesuai arahan pemilik proyek, login hanya username; akun penggunaan sementara Superadmin dengan role Administrator. Password yang ditentukan disimpan hanya di backend/.env lokal dan hash bcrypt database, tidak di source/.env.example. Username unik 3-50 karakter, case-insensitive; email tetap nullable sebagai kontak. Akun demo historis dinonaktifkan dan sesinya dicabut; seeder demo dihentikan. Bootstrap role tetap menyediakan tiga role tanpa menambah akun Pemohon/Keuangan. Tes mengelola fixture tiga role sementara yang dibersihkan sesudahnya. Tidak ada role SUPERADMIN baru atau penambahan kewenangan approval untuk Administrator.

## 16 November 2026: akses Administrator dan permohonan

Arahan pemilik proyek memperluas Administrator agar melihat semua menu, termasuk Permohonan, Monitoring, Approval & Koreksi dan Prioritas. Ini memperbarui pembatasan visibilitas menu pada brief awal. Halaman approval/prioritas tetap kerangka; tidak ada izin keputusan bisnis baru tanpa alur yang disepakati. Administrator dapat membuat dan mengajukan record miliknya; tidak menyamar sebagai pemohon lain. Monitoring untuk Keuangan/Administrator baca saja. Permohonan tahap ini lengkap sebagai draf, dapat diajukan satu kali, lalu terkunci. Dampak dan pengganti berupa fakta/alasan bebas, bukan skor yang dipilih pemohon. Data uji tidak disimpan sebagai seed permanen. Driver MariaDB mempertahankan DECIMAL sebagai string untuk menghindari pembulatan angka uang.

## 16 November 2026: approval Administrator dan perubahan fakta

Pemilik proyek menetapkan Administrator juga boleh approval dan dapat mengubah dampak/kondisi pengganti saat pemeriksaan. Ketentuan ini menggantikan pembatasan kewenangan Administrator pada brief awal dan catatan sebelumnya. Administrator/Keuangan dapat memulai pemeriksaan, menyimpan perubahan fakta dengan catatan, mengembalikan untuk koreksi, menyatakan valid, menyetujui atau menolak. Approval hanya dari VERIFIED, sedangkan penolakan/pengembalian dapat dilakukan dari UNDER_REVIEW atau VERIFIED. Perubahan fakta pada VERIFIED membuka kembali pemeriksaan; tidak dapat mengubah fakta sekaligus mengesahkannya melalui APPROVE. RETURNED dapat diperbaiki dan diajukan ulang pemilik, tanpa menghapus jejak koreksi. Keputusan final terkunci. Persetujuan merupakan keputusan manual dan bukan pencairan/ranking otomatis; detail pemeringkatan tetap tahap berikutnya. Tidak ada dependensi baru.

## 17 November 2026: pilihan kondisi untuk permohonan dan approval

Pemilik proyek meminta dampak dan pengganti menjadi pilihan yang dapat diatur. Dipakai ulang katalog C3/C5 agar tidak ada master/rating ganda. Menu khusus Master Dampak & Pengganti memberi akses pengaturan nama, keterangan, rating dan aktif; menu rating lama tetap memakai data yang sama. Input teks bebas pada request/review diganti ID pilihan. Teks lama dipertahankan; tidak ada backfill kategori berdasarkan tebakan teks. Snapshot label/rating/revisi disimpan server saat pemilihan/pemrosesan, tanpa FK yang akan menghalangi penghapusan aturan master. Validasi server menjaga pilihan baru sesuai kriteria dan aktif; APPROVE mempertahankan snapshot valid historis. Rating 1-5 adalah rating kondisi dan bukan bobot Fuzzy AHP. Tidak ditambahkan ketentuan bisnis scoring atau prioritas baru.

## 30 November 2026: approval dua tingkat

Pemilik proyek meminta hanya Checker dan Approver: koreksi kriteria hanya Checker, keputusan hanya Approver. Ini menggantikan hak gabungan Administrator/Keuangan pada implementasi sebelumnya. Ditambahkan approvalStage satu nilai per role tanpa BOTH; Keuangan bawaan Checker, Administrator bawaan Approver, custom lama hanya baca sampai ditetapkan. Setuju/tolak hanya setelah validasi Checker; pemeriksa dan pengambil keputusan berbeda. Checker masih dapat memperbaiki fakta valid dengan membuka ulang verifikasi. Data final/histori lama dipertahankan, sementara pending valid tanpa audit Checker perlu diverifikasi ulang. Tidak ada akun baru otomatis atau jenjang lanjutan.

## Dashboard keputusan

Dashboard menampilkan fakta operasional, bukan prioritas hasil hitung yang belum tersedia: status, nominal, antrean tahap, tanggal kebutuhan, tren dan konfigurasi yang berwenang. Ambang perhatian 0-7 hari dipakai untuk pemantauan tanggal saja dan tidak mengubah rating urgensi atau workflow. Ringkasan seluruh periode; tren enam bulan kalender berdasarkan createdAt WIB. Tidak dipasang chart.js karena diagram sederhana dapat ditampilkan dengan CSS dan teks yang dapat diakses. Tidak ada migration, dependency atau seed transaksi baru. Penjumlahan uang tetap string/BigInt agar total lintas record tidak kehilangan presisi.

## Prioritas Pengajuan berfilter

Sesuai brief dan arahan membuat menu Keuangan, dipilih perbandingan data VERIFIED yang menunggu keputusan. Normalisasi tetap rating/5 agar perubahan filter tidak mengubah skala skor. C1/C2/C4 mengikuti master saat hitung, C3/C5 mengikuti verifikasi Checker; semua sumber disimpan. Tanggal acuan bersama dan kebijakan kebutuhan lewat dipilih pada form: EXCLUDE (default aman, alasan tetap terlihat) atau CLAMP_ZERO (sertakan, jarak kebutuhan minimal 0 jika NEED_DATE). Tidak menetapkan kebijakan perusahaan tersembunyi. Riwayat immutable, hasil seri memakai competition ranking dan tie-key 12 desimal. Tidak ada model aktif otomatis, perubahan workflow approval, ekspor, alokasi anggaran atau pencairan.
