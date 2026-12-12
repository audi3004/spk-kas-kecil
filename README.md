# PRIKAS - PT Rajasa Group

PRIKAS adalah aplikasi pendukung keputusan prioritas pengajuan dana kas kecil. Fondasi tahap 1 sesuai PROJECT_BRIEF.md bagian 11?12. Antarmuka Indonesia, React + PrimeReact 10 styled mode + Tailwind 3; API Express + Sequelize 6 dengan MariaDB. Master Divisi/Bagian dan Master Jenis Transaksi sudah memiliki CRUD; fitur bisnis lainnya masih berupa kerangka, tanpa transaksi atau peringkat buatan.

## Database lokal yang sudah disiapkan

Per 13 November 2026, `backend/.env` menggunakan `DB_HOST=localhost`, `DB_PORT=3306`, `DB_NAME=prikas_db`, `DB_USER=root`, dan `DB_PASSWORD` kosong sesuai konfigurasi lokal pemilik proyek. Koneksi MariaDB 12.3.2, migration, seeder tiga role, dan pengujian integrasi telah berhasil. Pengaturan akun khusus pada panduan berikut tetap tersedia untuk instalasi lain/deployment.

Tabel fondasi: `roles`, `users`, `refresh_sessions`, serta metadata Sequelize. Per 16 November 2026 login memakai username. Akun penggunaan saat ini adalah **Superadmin** (role ADMINISTRATOR); tiga akun demo lama dinonaktifkan dan sesinya dicabut, tanpa menghapus referensi historisnya.

## Prasyarat dan instalasi

Node 22 LTS (teruji 22.17.0), npm 11.6.0, MariaDB lokal. Daftar versi terpilih dan kompatibilitas tersedia di docs/decisions.md dan package-lock.json. Instal tanpa force/legacy-peer-deps:

```powershell
npm ci
Copy-Item backend/.env.example backend/.env # hanya jika .env belum ada
Copy-Item frontend/.env.example frontend/.env # hanya jika .env belum ada
```

Pada workspace implementasi, backend/.env lokal telah dibuat dengan secret dan password demo acak; jangan menimpanya jika sudah disesuaikan. Instalasi baru memakai .env.example seperti di atas.

Isi backend/.env: DB_HOST/PORT/NAME/USER/PASSWORD sesuai database lokal. Buat database baru dan akun khusus melalui administrator MariaDB (jangan menggunakan akun root untuk aplikasi):

```sql
CREATE DATABASE spk_kas_kecil CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'spk_app'@'127.0.0.1' IDENTIFIED BY '<password-lokal>';
GRANT ALL PRIVILEGES ON spk_kas_kecil.* TO 'spk_app'@'127.0.0.1';
```

Akun migrasi memerlukan hak DDL; saat deployment pisahkan akun migrasi dari akun runtime dengan hak DML minimum. Jangan menyalin placeholder SQL sebagai password.

Buat dua secret acak berbeda, masing-masing setidaknya 32 karakter, lalu isi JWT_ACCESS_SECRET dan JWT_REFRESH_SECRET. Perintah berikut mengeluarkan satu secret; jalankan dua kali:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Untuk bootstrap lokal, isi `ADMIN_USERNAME=Superadmin` dan `ADMIN_PASSWORD` di backend/.env. Password minimal 12 karakter dan maksimal 72 byte UTF-8; nilai password tidak disimpan dalam source atau .env.example. Seeder hanya membuat akun jika username belum ada, tidak mereset password/status akun existing, dan menolak production. Seeder akun demo lama sudah dihentikan.

```powershell
npm run migrate
npm run seed:superadmin
npm run seed
npm run dev
```

Buka http://localhost:5173 dan masuk menggunakan username Superadmin dan password yang ditetapkan di .env. API http://localhost:5000/api/v1. Gunakan host localhost secara konsisten untuk origin/cookie. Vite mem-proxy /api ke backend sehingga cookie same-origin. Jika port frontend berubah, sesuaikan CORS_ORIGINS. .env backend dibaca relatif terhadap folder backend, termasuk ketika dipanggil dari root.

## Perintah

| Perintah                        | Tujuan                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------ |
| npm run dev                     | Frontend dan backend watch                                                                       |
| npm run build                   | Build produksi frontend                                                                          |
| npm run lint                    | ESLint semua source                                                                              |
| npm test                        | Tes HTTP auth/izin dengan repository test in-memory, tanpa database pengganti                    |
| npm run test:db -w backend      | Integrasi MariaDB nyata setelah migrate/seed, memakai akun fixture sementara dan membersihkannya |
| npm run migrate                 | Migration Sequelize                                                                              |
| npm run migrate:undo -w backend | Rollback migration terakhir; menghapus tabel fondasi, gunakan hanya database kosong/simulasi     |
| npm run seed                    | Seluruh seeder pending (master dan bootstrap lokal)                                              |
| npm start -w backend            | API tanpa watcher                                                                                |
| npm run preview -w frontend     | Pratinjau build; API harus disediakan reverse proxy / VITE_API_URL                               |

## API dan sesi

GET /health, GET /ready; POST /auth/login {username,password}, POST /auth/refresh, POST /auth/logout, GET /auth/me, GET /access/{pemohon,keuangan,administrator}, seluruhnya di /api/v1. POST auth wajib header Origin sesuai allowlist. Endpoint profil/access memakai Authorization: Bearer <accessToken>. Respons sukses {data}; error {error:{code,message,details?}}. Validasi 422, autentikasi 401, izin 403, konflik kelak 409, limit 429, readiness 503. Tidak ada endpoint daftar bisnis; validator pagination/filter/sort whitelist tersedia di backend/src/validators/listQuery.js; kontrak daftar dan metadata pagination akan dipakai saat endpoint bisnis disepakati.

Access token hanya di memori. Refresh cookie HttpOnly dengan rotasi/hash database dan pencabutan pada reuse/logout. Status aktif dan sesi diperiksa setiap akses. Muat ulang frontend memulihkan sesi via refresh; sesi berakhir membawa pengguna ke login. Request refresh single-flight per tab dan retry dibatasi sekali. localStorage hanya menyimpan appearance (warna, mode, skala).

## Produksi dan verifikasi

Build menghasilkan frontend/dist; host dengan fallback SPA ke index.html dan reverse proxy /api. Gunakan HTTPS, COOKIE_SECURE=true, origin eksplisit, secret kuat, dan TRUST_PROXY sesuai hop proxy; jangan mengekspos database. SameSite=Lax disarankan untuk same-origin. Topologi cross-site memerlukan peninjauan CSRF sebelum digunakan. Backend mendengarkan loopback untuk reverse proxy lokal.

Menu: Administrator dapat melihat semua menu. Permohonan tersedia untuk semua role: Pemohon melihat miliknya sendiri, sedangkan Administrator/Keuangan melihat seluruh pemohon. Kriteria, bobot, master dan pengguna tetap dikelola Administrator. Approval & Koreksi dapat ditindaklanjuti Administrator/Keuangan; Prioritas masih kerangka.

Panel Pengaturan Tampilan tersedia lewat ikon palet/menu profil: biru/hijau, light/dark/system, skala kecil/normal/besar dan reset. Preferensi bertahan saat reload. Sidebar menjadi drawer pada layar kecil. Uji manual setelah seed: login Superadmin, reload, refresh/logout, tema dan overlay di kedua mode, layar 390px/desktop, keyboard/focus. Pengujian izin tiga role memakai fixture akun sementara dalam tes integrasi.

Status pemeriksaan dan keterbatasan aktual: docs/progress.md. Arsitektur: docs/architecture.md. Jangan menganggap tes repository sebagai bukti integrasi MariaDB.

## Master Divisi/Bagian

Administrator dapat membuka `/master/divisi-bagian` (URL lama `/master/unit` dialihkan), untuk menambah, mencari, mengurutkan, mengubah dan menghapus data melalui tabel. Data cukup kode unik, nama, dan keterangan opsional. Tabel `divisions` dibuat dengan `npm run migrate`; data awal contoh dapat diisi secara eksplisit melalui `npm run seed:divisions`. Hapus memerlukan konfirmasi di UI.

API CRUD: `GET/POST /api/v1/divisions`, `GET/PUT/DELETE /api/v1/divisions/:id`. Seluruh endpoint hanya untuk Administrator dan memakai Bearer access token. Detail kontrak: [docs/api-divisions.md](docs/api-divisions.md). Uji CRUD MariaDB termasuk izin dan validasi dijalankan lewat `npm run test:db -w backend`; data dan sesi uji dibersihkan berdasarkan ID yang dibuat tes.

### Seeder bagian perusahaan

Jalankan `npm run seed:divisions` setelah migration. Data bagian sesuai daftar pemilik proyek:

| Kode        | Bagian           |
| ----------- | ---------------- |
| AWARD       | Award Ceremony   |
| PUBLISHING  | Publishing       |
| ASSESSMENT  | Assessment       |
| PUBLICATION | Publication      |
| NETWORKING  | Networking Event |
| CONFERENCE  | Conference       |

Publishing dan Publication merupakan dua bagian terpisah. Keterangan dibiarkan kosong karena belum diberikan. Kode adalah identitas teknis awal dan dapat diubah melalui menu master.

Runner memproses seeder historis dan seeder penyesuaian perusahaan sesuai urutan, serta melewati riwayat yang sudah tercatat. Seeder penyesuaian hanya menghapus 12 contoh umum lama jika kode, nama, keterangan, serta timestamp-nya masih sama seperti saat dibuat. Data yang telah diedit atau ditambahkan sendiri dipertahankan. Data bagian asli yang sudah ditemukan berdasarkan kode atau nama juga tidak ditimpa. Seluruh penyesuaian dilakukan dalam transaksi.

Perintah ini menolak production, tidak menjalankan seeder akun demo, tidak menghapus riwayat, dan tidak mengisi ulang bagian yang sengaja dihapus setelah seed tercatat. Undo otomatis tidak disediakan.

## Master Jenis Transaksi dan Kepentingan

Buka menu **Master Jenis Transaksi** sebagai Administrator. Tabel memuat kode, bagian, nama transaksi, contoh penggunaan, serta skala dan tingkat kepentingan. Tersedia pencarian, filter bagian/kepentingan, sorting, pagination, tambah, ubah dan hapus dengan konfirmasi. Dropdown tingkat kepentingan menampilkan definisinya saat dipilih.

Skala tetap 1-5 disimpan pada tabel referensi `importance_levels`, tanpa menu CRUD terpisah. Jenis transaksi terhubung ke bagian dan skala melalui foreign key. Bagian yang masih dipakai tidak dapat dihapus. Rating ini terpisah dari bobot kriteria Fuzzy AHP; belum ada perhitungan skor.

```bash
npm run migrate
npm run seed:transaction-types
```

Pada workspace ini migration dan seed sudah berhasil dijalankan: **5 tingkat kepentingan dan 24 jenis transaksi** sesuai daftar pemilik proyek. Runner aman dipanggil ulang dan tidak menimpa data existing. Dokumentasi API: [docs/api-transaction-types.md](docs/api-transaction-types.md). Jalankan `npm run test:db -w backend` untuk pengujian integrasi MariaDB seluruh modul.

## Aturan Rating Kriteria

Administrator dapat membuka menu **Aturan Rating Kriteria** untuk mengatur nominal (C4), dampak penundaan (C3), ketiadaan pengganti (C5), dan waktu/urgensi (C2). Tambah atau hapus kondisi, isi nama/penjelasan dan rating 1-5, lalu simpan. Nominal memakai rentang rupiah; waktu memakai rentang hari dengan pilihan dasar penilaian yang wajib ditentukan. Dampak/pengganti memakai kondisi yang diisi Administrator.

Migration membuat katalog dengan aturan kosong. Pemilik proyek kemudian menyetujui seed simulasi lokal sebanyak 14 kondisi. Jalankan `npm run migrate` lalu `npm run seed:rating-criteria` untuk instalasi baru. Seed tidak menimpa pengaturan yang sudah diubah; rerun melewati riwayat yang sudah tercatat. Rincian: [docs/proposed-rating-seed.md](docs/proposed-rating-seed.md). Data ini bukan kebijakan final dan belum menghasilkan perhitungan prioritas. C1 tetap di Master Jenis Transaksi dan bobot Fuzzy AHP tetap di Kriteria & Bobot.

Rentang memakai batas bawah termasuk dan batas atas tidak termasuk; mulai dari 0, tanpa gap/overlap, dan batas atas terakhir kosong. Nilai rupiah dikirim sebagai string desimal dengan titik, tanpa pemisah ribuan. Jika muncul konflik perubahan, muat ulang pengaturan sebelum menyimpan. Detail API dan batasan: [docs/api-rating-criteria.md](docs/api-rating-criteria.md).

## Kriteria & Bobot (Fuzzy AHP)

Sebagai Administrator, buka **Kriteria & Bobot**, pilih **Buat Draft Model**, beri nama dan tentukan kriteria yang disertakan (minimal dua). Lima kriteria menghasilkan sepuluh pertanyaan. Untuk tiap pasangan pilih kiri/kanan yang lebih penting atau sama penting, lalu tingkat kepentingan. Jawaban dapat disimpan bertahap; pilih **Simpan & Hitung Bobot** setelah semua terisi.

Tab **Hasil & Konsistensi** menampilkan CR, bobot normal, persentase, matriks crisp/fuzzy dan rincian geometric mean/centroid. Tombol **Aktifkan** tersedia jika jawaban lengkap dan CR <=0.10. Mengaktifkan satu model otomatis menonaktifkan model sebelumnya. **Nonaktifkan** mengosongkan model aktif; hasil historis tetap disimpan. Model yang pernah aktif dikunci; gunakan **Buat Versi Draft Baru** untuk mengubahnya. Kriteria yang tidak disertakan hanya nonaktif pada model itu.

Migration sudah diterapkan di workspace. Instalasi baru memakai `npm run migrate`. Model awal simulasi dapat diisi lewat `npm run seed:weight-model`; statusnya tetap Draft dan tidak diaktifkan otomatis. Penghitungan menggunakan Buckley geometric mean TFN dan centroid; tabel fuzzy adalah pilihan operasional PRIKAS yang harus diselaraskan dengan metodologi skripsi, bukan klaim tabel tunggal wajib dari Buckley. [Metode, skala dan pembanding manual](docs/fuzzy-ahp-method.md), [kontrak API](docs/api-weight-models.md). Belum ada pemeringkatan atau approval pengajuan pada fitur ini.

### Model default dan hapus draft

Lima kriteria default mengikuti brief bagian 7: C1 Kepentingan Jenis Transaksi, C2 Urgensi, C3 Dampak Penundaan, C4 Nominal Pengajuan, C5 Ketiadaan Pengganti Sementara yang Layak. Brief tidak menyediakan jawaban kuesioner atau bobot default; contoh awal dibuat sesuai izin pemilik proyek sebagai simulasi, bukan hasil survei ahli.

Model **Model Awal PRIKAS (Simulasi)** sudah di-seed sebagai Draft dengan 10 jawaban dan hasil konsisten (CR 0). Urgensi dan Dampak diutamakan, Kepentingan Jenis Transaksi/Pengganti berikutnya, lalu Nominal. Bobot dihitung mesin Buckley dari jawaban, tidak diketik sebagai persentase. Tinjau dan sesuaikan sebelum aktivasi. Untuk instalasi baru:

```bash
npm run migrate
npm run seed:weight-model
```

Di draft lain, tombol **Gunakan Contoh Awal** mengisi jawaban contoh hanya untuk kriteria yang sedang disertakan, setelah konfirmasi. Simpan dan hitung untuk memperbarui hasil. Draft baru biasa tetap boleh dibuat kosong.

Tombol **Hapus Draft** tersedia di daftar dan detail draft, dengan konfirmasi penghapusan permanen. API memeriksa role, revisi, status dan apakah model pernah aktif. Model published/aktif/nonaktif tidak bisa dihapus. Draft dengan model turunan juga tidak dapat dihapus sampai referensinya dilepas melalui penghapusan draft turunan; relasi dilindungi foreign key. Model existing tidak ditimpa oleh seed, dan rerun command melewati riwayat yang sudah tercatat. Draft default yang sengaja dihapus tidak muncul kembali otomatis.

## Login username dan akun Superadmin

Login menerima `{username,password}` saja; field email ditolak. Username 3-50 karakter, huruf/angka/titik/garis bawah/tanda hubung, tanpa spasi; kapitalisasi tidak membedakan login. Profil sesi dan menu profil menampilkan username. Email tetap tersedia sebagai kontak opsional, bukan identitas login.

Migration `202611160001-username-login.cjs` mengisi username unik untuk akun lama tanpa mengubah id/referensinya. Bootstrap `npm run seed:superadmin` membuat akun Administrator dari ADMIN_USERNAME/ADMIN_PASSWORD pada .env lokal. Tiga akun demo lama hanya dinonaktifkan, beserta sesi mereka, agar histori model tidak kehilangan identitas pembuat. Seeder historis demo tidak lagi membuat akun.

Pada workspace ini Superadmin sudah dibuat menggunakan password yang diminta pemilik proyek. Rerun seed tidak mereset password dan tidak mengaktifkan ulang akun existing. Pengujian database tidak memakai password Superadmin atau akun demo: fixture tiga role dibuat dengan username/password acak, lalu pengguna dan sesi fixture dibersihkan setelah tes.

## Pengguna & Hak Akses

Sebagai Administrator, buka **Pengguna & Hak Akses**. Tersedia tabel pencarian/filter role/status, pagination dan pengurutan; **Tambah Pengguna**, ubah nama/username/role, aktif/nonaktif, dan **Reset Password**. Form role menampilkan ringkasan menu yang dapat dibuka. Role sesuai brief: Pemohon, Keuangan, Administrator.

Password awal/reset minimal 12 karakter dan maksimal 72 byte UTF-8, disimpan hash bcrypt. Perubahan akses atau reset mencabut sesi pengguna; akun yang diaktifkan kembali harus login lagi. Role/status akun yang sedang digunakan dilindungi. Akun nonaktif dan referensinya dipertahankan. Filter awal hanya akun aktif, sehingga akun demo historis tidak muncul kecuali memilih status nonaktif/semua.

Migration revision sudah dijalankan di workspace; instalasi baru menjalankan `npm run migrate`. Tidak ada tambahan akun contoh; Superadmin yang sudah dibuat tetap dipertahankan. API dan aturan detail: [docs/api-users.md](docs/api-users.md).

## Permohonan dan monitoring

Buka **Permohonan** lalu **Tambah permohonan**. Isi kebutuhan, divisi/bagian, jenis transaksi sesuai bagian, kegiatan, nominal rupiah, tanggal dibutuhkan, pilihan dampak penundaan dan pilihan kondisi pengganti. Nominal diisi tanpa pemisah ribuan, misalnya `250000,00`. Simpan draf, periksa melalui detail, lalu klik ikon **Ajukan** pada baris tabel. Draf milik sendiri dapat diedit/dihapus; data yang diajukan terkunci sampai dikembalikan untuk koreksi. Daftar menyediakan pencarian, status, pagination, urutan dan format rupiah/tanggal Indonesia. Formulir dua kolom menjadi satu kolom pada layar kecil.

Administrator tetap membuat permohonan atas namanya sendiri. Administrator/Keuangan membaca seluruh pemohon langsung melalui **Permohonan**. Koreksi dilakukan Checker dan keputusan oleh Approver melalui Approval & Koreksi. Rating otomatis dan pencairan belum tersedia. Lampiran belum tersedia. Terapkan migration dengan `npm run migrate -w backend`. Restart backend/frontend development jika proses lama masih berjalan. Kontrak dan batas fitur: [API Permohonan](docs/api-requests.md).

## Approval & Koreksi

Approval berjalan dalam dua tahap. **Checker** membuka pengajuan, klik **Mulai pemeriksaan**, mengoreksi dampak/kondisi pengganti dengan catatan, lalu **Nyatakan valid - teruskan ke Approver**. **Approver** hanya membaca hasil Checker dan memilih **Setujui** atau **Tolak** dengan catatan, tanpa kolom koreksi. Keputusan hanya dapat diambil pada data VERIFIED oleh pengguna yang berbeda dari Checker. Perubahan fakta oleh Checker setelah valid membuka pemeriksaan kembali dan memerlukan verifikasi ulang.

Untuk data yang belum lengkap, gunakan **Kembalikan untuk koreksi** dan tulis hal yang perlu diperbaiki. Pemohon membuka **Permohonan**, memilih status **Perlu koreksi**, membaca catatan, menyimpan perbaikan, lalu mengajukan ulang. Semua perubahan/keputusan mempunyai riwayat pemeriksa, waktu, catatan, serta fakta sebelum/sesudah. Filter Approval default **Diajukan**; pilih **Sedang diperiksa**, **Valid** atau kosongkan filter untuk melanjutkan pemeriksaan berikutnya. Monitoring dan detail pemohon mengikuti status terbaru.

Migration `202611160004-request-events.cjs` telah diterapkan di workspace; instalasi lain jalankan `npm run migrate`. Tidak ada seed pengajuan/keputusan. Tidak ada pencairan dana atau penghitungan prioritas otomatis saat approval. Kontrak lengkap: [API Permohonan dan Approval](docs/api-requests.md).

## Master Dampak & Pengganti

Administrator membuka **Master Dampak & Pengganti**, lalu pilih tab Dampak (C3) atau Ketiadaan Pengganti (C5). Atur nama kondisi, keterangan, rating 1-5, dan checkbox aktif, kemudian **Simpan Pengaturan**. Data yang sama juga dapat dikelola melalui Aturan Rating Kriteria. Contoh seed C3: dampak ringan/sedang/berat; C5: pengganti layak tersedia, tersedia tetapi terbatas, atau tidak ada pengganti layak.

Form Permohonan dan Approval kini menggunakan dropdown dengan keterangan kondisi. Rating kategori ditentukan backend dari master; bobot Fuzzy AHP tetap terpisah di Kriteria & Bobot. Kondisi nonaktif tidak ditawarkan untuk pilihan baru. Nama/rating disimpan sebagai snapshot agar perubahan master tidak mengubah data dan riwayat yang sudah tercatat. Data lama tetap terbaca; pilih kategori ketika mengedit/mengajukan atau memverifikasi data lama.

Migration `202611170001-request-condition-choices.cjs` sudah diterapkan di workspace. Instalasi lain menjalankan `npm run migrate`; tidak ada dependensi baru. Seed simulasi C3/C5 yang sudah ada digunakan kembali, tanpa menimpa pengaturan perusahaan. Rincian kontrak/migrasi ada di [API Permohonan](docs/api-requests.md).

## Penggabungan monitoring - 21 November 2026

Menu Monitoring Pengajuan digabung ke **Permohonan**. Administrator dan Keuangan melihat seluruh permohonan beserta pemohon, status, filter dan riwayat; Pemohon tetap hanya melihat miliknya. Administrator tetap dapat menambah permohonan dan mengedit/menghapus draf atau memperbaiki RETURNED miliknya sendiri. Keuangan membaca daftar dan mengambil tindakan melalui Approval & Koreksi. Tautan lama `/monitoring-pengajuan` mengarah ke `/pengajuan-saya`. Tidak ada perubahan database atau izin mutasi record orang lain.

## Hak akses dan tahap Checker/Approver

Di sidebar, kelompok **Master Data** berisi menu master, aturan rating dan kriteria/bobot. Kelompok **Administrator** memisahkan **Pengguna** dari **Master Hak Akses**. Kelompok dapat dibuka/tutup, termasuk pada drawer mobile. Hak akses baru dibuat melalui Master Hak Akses dengan pilihan menu, cakupan permohonan dan izin membuat permohonan sendiri; kemudian ditetapkan pada akun melalui Pengguna.

Jika menu Approval & Koreksi diaktifkan, pilih kewenangan **Checker**, **Approver**, atau **Hanya melihat**. Satu hak akses hanya memiliki satu tahap. Bawaan saat ini: **Keuangan = Checker**, **Administrator = Approver**, **Pemohon = tanpa tindakan approval**. Administrator bawaan tetap dilindungi untuk menjaga akses pengelolaan; membuat Checker/Approver tambahan dilakukan dengan hak akses baru dan akun yang berbeda. Tidak dibuat akun uji permanen.

Migration `202611300002-checker-approver.cjs` telah diterapkan. Sesi pengguna yang mempunyai menu approval dicabut agar masuk ulang menggunakan kewenangan terbaru. Data dan keputusan final lama dipertahankan. Permohonan valid lama yang belum memiliki audit tahap Checker harus diverifikasi ulang oleh Checker sebelum keputusan. Detail API: [Hak Akses](docs/api-roles.md), [Permohonan](docs/api-requests.md).

## Dashboard informatif

Dashboard memakai data permohonan nyata sesuai hak akses: kartu nominal/jumlah, antrean Checker/Approver atau draf/koreksi pribadi, kebutuhan lewat tanggal atau dalam 7 hari, distribusi status, tren enam bulan, serta ringkasan per bagian. Administrator/pengguna berizin juga melihat status model aktif, jumlah aturan rating aktif, akun dan hak akses. Semua nilai uang tetap presisi dan kalender mengikuti Asia/Jakarta.

Klik **Perbarui data** untuk memuat ringkasan terbaru. Buka detail kebutuhan tanpa mengubah data, atau lanjutkan ke Permohonan/Approval dengan filter dan detail yang sesuai. Ringkasan periode adalah seluruh data; tren memakai tanggal pembuatan. Daftar kebutuhan mendekati tanggal bukan peringkat Fuzzy AHP. Tidak ada saldo kas/pencairan atau skor prioritas buatan. Dashboard-only tidak memberi akses ke data permohonan.

Tidak diperlukan migration atau seed baru untuk dashboard. Backend tetap port 5000. Rincian definisi angka, scope dan pengujian: [API Dashboard](docs/api-dashboard.md). Pemeriksaan visual browser belum dilakukan.

## Prioritas Pengajuan untuk Keuangan

Menu **Prioritas Pengajuan** menyediakan filter bagian, jenis transaksi, tanggal kebutuhan, nama kebutuhan dan tanggal acuan bersama. Kandidat hanya permohonan yang valid dari Checker dan belum diputuskan. Pilih kebijakan tanggal lewat, lalu **Hitung & simpan peringkat**. Tabel menampilkan ranking, pemohon, nominal, tanggal kebutuhan dan skor; **Lihat skor** menjelaskan rating, bobot dan kontribusi tiap kriteria. Data yang belum layak dihitung ditampilkan terpisah dengan alasan.

Bobot diambil dari model Fuzzy AHP aktif, kemudian diagregasi dengan rating / 5 sesuai konfigurasi. Jika model belum aktif, pengelola harus meninjau/ mengaktifkannya di Kriteria & Bobot; sistem tidak memakai bobot buatan atau mengaktifkan model otomatis. Peringkat membantu keputusan dan tidak otomatis menyetujui/mencairkan dana.

Tab **Riwayat perhitungan** menyimpan snapshot model, aturan, data terverifikasi, filter dan skor. Riwayat tidak berubah ketika master/status berubah, dan tautan Approval selalu membuka status terkini. Migration `202611300003-priority-batches.cjs` sudah diterapkan di workspace; instalasi lain jalankan `npm run migrate`. Tidak ada seed prioritas atau paket tambahan. Definisi rumus, tanggal dan API: [Prioritas Pengajuan](docs/api-priorities.md).

## Dokumentasi kode pembobotan Fuzzy AHP

[Dokumentasi code generation per langkah](docs/fuzzy-ahp-code-generation.md) menjelaskan jawaban kuesioner hingga bobot akhir dengan potongan source, lokasi/baris kode, rumus, diagram alur dan contoh angka dari mesin aplikasi. Contoh dapat dijalankan melalui `node docs/examples/fuzzy-ahp-example.cjs`, tanpa database atau perubahan model aktif.

### Skala TFN v2

Jalankan `npm run migrate` untuk memperbarui Draft yang belum pernah aktif ke `buckley-tfn-centroid-v2` sesuai tabel proyek (3 Desember 2026). Jawaban tetap disimpan; hasil Draft harus dihitung ulang. Model yang pernah aktif dan snapshot prioritas tetap memakai hasil historisnya. Untuk memakai tabel baru pada model lama: Versi Draft Baru -> Hitung -> Aktifkan. Profil lama tidak dapat dipakai menghitung prioritas baru.

### Reset data transaksi dan bobot lokal

`node backend/scripts/reset-project.cjs` menampilkan pratinjau. Tambahkan `--execute` untuk mereset database lokal `prikas_db` non-production. Utilitas membuat cadangan SQL lengkap di `backups/` (diabaikan Git), lalu menghapus permohonan, audit transaksi, hasil prioritas dan sesi login dalam satu transaksi. Seluruh master, hak akses, pengguna, password dan metadata migration/seeder dipertahankan. Model bobot diganti satu Model Awal PRIKAS (Simulasi) dengan jawaban default, perhitungan TFN terbaru dan status Draft; tinjau lalu aktifkan melalui aplikasi. Nomor versi tetap meningkat.

Pemulihan master yang sempat terhapus dapat dilakukan dengan `--restore-masters=NAMA_CADANGAN.sql`; hanya INSERT master/role/pengguna dari cadangan di folder backups yang diproses, tanpa menjalankan DDL atau memulihkan transaksi. Data yang sudah ada tidak ditimpa. Opsi `--provision-users` menambahkan role standar yang belum ada, akun untuk role aktif non-Pemohon/non-Administrator, dan akun `pemohon_<nama_divisi>` untuk setiap divisi. Akun administrator yang ada dipertahankan. Akun lama tidak diubah passwordnya. Akun Pemohon per divisi memakai penamaan sesuai divisi; opsi ini tidak menambahkan pembatasan akses berdasarkan divisi pada aplikasi.

Password awal akun baru lokal adalah `PrikasUser123!`. Daftar kredensial disimpan privat di `backups/prikas-new-accounts-*.json`. Login kembali sesudah reset. Cadangan berisi data privat dan hash password; simpan secara lokal. Opsi tambahan tetap hanya pratinjau kecuali disertai `--execute`.

### Aturan Rating Kriteria dalam satu menu

Menu Master Data > Aturan Rating Kriteria memuat tab C1 Jenis Transaksi, C2 Waktu/Urgensi, C3 Dampak, C4 Nominal dan C5 Ketiadaan Pengganti. CRUD jenis transaksi dan kepentingan ada di C1; master dampak/pengganti menggunakan editor aturan C3/C5 yang sama. URL lama mengarah ke tab terkait. Hak akses modul disatukan pada `ratings`; jalankan `npm run migrate` untuk memindahkan izin lama `conditions`/`transactionTypes` dan login kembali bila sesi dicabut. Izin gabungan memberi akses pengaturan seluruh C1-C5. Bobot Fuzzy AHP tetap di menu Kriteria & Bobot.

Skala tampilan tersedia pada Pengaturan Tampilan: Sangat kecil 10px, Kecil 12px, Normal 14px (default), Besar 16px, dan Sangat besar 18px. Pilihan disimpan pada browser dan diterapkan melalui ukuran root rem, termasuk komponen overlay.

## Checklist Black Box dan UAT

[Checklist Black Box Testing dan UAT PRIKAS](docs/blackbox-uat-checklist.md) berisi 60 kasus Black Box dan 10 skenario UAT, data pembanding, kolom hasil aktual/status/bukti, lembar temuan, rekap dan formulir persetujuan. Status awal Belum Diuji; isi berdasarkan pelaksanaan langsung oleh penguji/perwakilan pengguna.
