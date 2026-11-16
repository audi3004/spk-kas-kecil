# PROJECT BRIEF — SPK Prioritas Pengajuan Dana Kas Kecil

Versi: 1.0 · 11 November 2026  
Status: acuan awal implementasi; detail fitur dibahas bertahap bersama pemilik project.

## 1. Identitas dan tujuan

Judul skripsi: **Sistem Pendukung Keputusan Penentuan Prioritas Pengajuan Dana Kas Kecil Menggunakan Metode Fuzzy AHP Berbasis Web pada PT Rajasa Group**.

Aplikasi membantu pemohon mengajukan kebutuhan, keuangan memverifikasi dan menentukan tindak lanjut, serta administrator mengatur model penilaian. Gunakan data simulasi, bukan data keuangan asli. Hasil peringkat adalah rekomendasi pendukung keputusan dan tidak otomatis menjadi persetujuan atau pencairan dana.

Bahasa antarmuka: Indonesia. Format nominal: rupiah. Zona waktu bisnis: Asia/Jakarta. Tanggal kebutuhan disimpan sebagai DATE; timestamp audit disimpan konsisten dalam UTC dan ditampilkan dalam zona waktu bisnis.

## 2. Keputusan teknologi

| Bagian            | Ketentuan                                                                        |
| ----------------- | -------------------------------------------------------------------------------- |
| Bahasa            | JavaScript untuk frontend dan backend; jangan beralih ke TypeScript tanpa arahan |
| Frontend          | React JS dengan Vite                                                             |
| Routing           | React Router DOM                                                                 |
| Komponen UI       | PrimeReact dengan styled mode dan PrimeIcons                                     |
| Styling           | Tailwind CSS untuk layout, spacing, responsivitas, dan utility pendukung         |
| Backend           | Node.js + Express JS, REST API                                                   |
| ORM               | Sequelize                                                                        |
| Database          | MariaDB, gunakan dialect `mariadb` dan driver `mariadb`                          |
| Autentikasi       | JWT access token dan refresh token dengan pengelolaan sesi                       |
| Pengelolaan paket | npm dan package-lock.json                                                        |

Gunakan Node.js LTS serta versi dependensi stabil yang kompatibel pada saat implementasi. Periksa engines dan peerDependencies sebelum instalasi. Simpan versi terpilih dalam lockfile dan dokumentasikan di README. Jangan memakai `--force` atau `--legacy-peer-deps` untuk menutupi konflik.

Baseline UI yang disarankan: PrimeReact 10.x styled mode dan Sequelize 6.x. Ini pilihan fondasi, bukan klaim versi terbaru. Verifikasi ketersediaan dan kompatibilitas React, Vite, Node, dan Tailwind saat memulai. Jika baseline tidak kompatibel, jelaskan masalah dan ajukan pilihan migrasi sebelum mengganti major version PrimeReact. Jangan mencampur contoh API PrimeReact dari major version berbeda.

## 3. Paket pendukung

Daftar berikut adalah rekomendasi awal. Pasang sesuai tahap pengerjaan; jangan memasang seluruh paket opsional di awal.

| Area                           | Paket                                                      | Tujuan dan waktu penggunaan                                                    |
| ------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------ |
| UI wajib                       | react, react-dom, react-router-dom, primereact, primeicons | Fondasi frontend                                                               |
| Build dan CSS                  | vite, @vitejs/plugin-react, tailwindcss                    | Konfigurasi plugin Tailwind mengikuti major version terpilih                   |
| Request API                    | axios                                                      | Instance terpusat, timeout, penanganan error dan refresh sesi                  |
| Server state                   | @tanstack/react-query                                      | Cache, loading, invalidation data API; bukan tempat menyimpan seluruh state UI |
| Form                           | react-hook-form, @hookform/resolvers, zod                  | Validasi form; gunakan Controller untuk komponen PrimeReact yang memerlukannya |
| Tanggal                        | dayjs                                                      | Format tanggal; aktifkan utc/timezone bila diperlukan                          |
| Utility UI                     | clsx                                                       | Penyusunan class kondisional                                                   |
| Backend wajib                  | express, sequelize, mariadb, jsonwebtoken                  | API, ORM, koneksi database, JWT                                                |
| Password dan cookie            | bcrypt, cookie-parser                                      | Hash password dan pembacaan refresh cookie                                     |
| Validasi backend               | zod                                                        | Validasi body, params, query dan environment; backend tetap otoritatif         |
| Konfigurasi                    | dotenv                                                     | Konfigurasi environment lokal                                                  |
| Proteksi API                   | helmet, cors, express-rate-limit                           | Header, origin allowlist, pembatasan login dan refresh                         |
| Logging                        | pino, pino-http                                            | Log terstruktur dengan redaksi token, password, dan cookie                     |
| Migrasi database               | sequelize-cli                                              | Migration dan seeder; konfigurasi CLI disesuaikan dengan modul backend         |
| Development                    | nodemon, concurrently, eslint, prettier                    | Backend watch, menjalankan frontend/backend, konsistensi kode                  |
| Pengujian                      | vitest, supertest                                          | Perhitungan, auth, otorisasi API dan integrasi penting                         |
| Uji UI opsional                | @testing-library/react, @testing-library/jest-dom, jsdom   | Interaksi UI penting jika dibutuhkan                                           |
| Lampiran, tahap berikutnya     | multer                                                     | Upload terbatas, ketika fitur lampiran dikerjakan                              |
| Grafik, tahap berikutnya       | chart.js                                                   | Hanya bila dashboard memakai komponen Chart PrimeReact                         |
| Presisi angka, bila diperlukan | decimal.js                                                 | Hitungan/desimal terkontrol jika ada kebutuhan nyata                           |

Gunakan React Context untuk sesi dan preferensi tampilan; belum perlu Redux/Zustand. Gunakan komponen Toast, Dialog, dan ConfirmDialog dari PrimeReact agar tidak menambah library notifikasi/modal lain. Jangan memasang PrimeFlex jika Tailwind sudah mencukupi. Redis, antrean job, microservices, dan Docker bukan syarat awal.

## 4. Tampilan dan preferensi pengguna

Bangun layout dashboard yang rapi: topbar, sidebar yang dapat diperkecil, breadcrumb, area konten, dan menu profil. Sidebar menjadi drawer di layar kecil. Tabel dan form harus tetap bisa digunakan pada handphone.

Sediakan panel **Pengaturan Tampilan** yang bisa dibuka oleh semua pengguna:

- Tema warna: minimal dua pilihan yang kompatibel dengan PrimeReact, misalnya biru dan hijau.
- Mode: light, dark, dan mengikuti sistem.
- Skala antarmuka: kecil, normal, besar; baseline usulan root font-size 14, 16, dan 18 px.
- Tombol kembali ke pengaturan awal.
- Simpan hanya preferensi tampilan di localStorage agar bertahan setelah reload. Preferensi tidak boleh memengaruhi hak akses atau penilaian.

Gunakan mekanisme theming resmi untuk major version PrimeReact yang dipilih. Pada baseline v10, gunakan tema light/dark yang berpasangan, mekanisme pergantian stylesheet tema, dan skala berbasis rem. Skala bukan `transform: scale()` atau browser zoom. Implementasikan ThemeProvider/AppearanceProvider aplikasi agar perubahan berlaku konsisten pada komponen dan overlay.

PrimeReact menyediakan komponen utama; Tailwind mendukung layout dan utility. Atur urutan CSS/cascade layers serta reset/preflight dengan benar. Hindari dua sistem warna yang bertentangan. Hindari stylesheet override global untuk setiap komponen. Periksa Select/Dropdown, Dialog, Toast, DataTable, kalender, focus ring, dan kontras pada kedua mode.

## 5. Role dan akses

| Role          | Akses utama                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------ |
| PEMOHON       | Dashboard pribadi, membuat pengajuan, melihat data/status milik sendiri, menindaklanjuti koreksi |
| KEUANGAN      | Dashboard keuangan, monitoring, verifikasi, approval/koreksi, rekomendasi prioritas              |
| ADMINISTRATOR | Dashboard administrasi, kriteria dan bobot, master data, pengguna dan hak akses                  |

Administrator mengelola konfigurasi model sesuai permintaan pemilik project. Akses pengaturan kriteria untuk keuangan hanya diberikan jika kelak disepakati. Administrator tidak otomatis memiliki kewenangan menyetujui pengajuan.

Hak akses wajib diperiksa di API dan terhadap kepemilikan record; menyembunyikan menu frontend saja tidak cukup. Kewenangan pembaca hasil peringkat dan audit mengikuti role dan akan dirinci saat fiturnya dikerjakan.

## 6. Menu dan routing awal

| Menu                   | Route usulan            | Pengguna      | Fungsi                                                                            |
| ---------------------- | ----------------------- | ------------- | --------------------------------------------------------------------------------- |
| Dashboard              | /dashboard              | Semua role    | Ringkasan sesuai kewenangan                                                       |
| Pengajuan Saya         | /pengajuan-saya         | PEMOHON       | Daftar milik sendiri, input, detail, status, riwayat/koreksi                      |
| Monitoring Pengajuan   | /monitoring-pengajuan   | KEUANGAN      | Pemantauan lintas pemohon, pencarian dan filter; terpisah dari tindakan approval  |
| Approval & Koreksi     | /approval-koreksi       | KEUANGAN      | Antrean pemeriksaan, detail, catatan koreksi, tindak lanjut dan keputusan         |
| Prioritas Pengajuan    | /prioritas-pengajuan    | KEUANGAN      | Rekomendasi peringkat dan rincian skor setelah verifikasi; fitur tahap berikutnya |
| Kriteria & Bobot       | /kriteria-bobot         | ADMINISTRATOR | Kriteria, kuesioner pasangan, konsistensi, bobot dan versi model                  |
| Master Jenis Transaksi | /master/jenis-transaksi | ADMINISTRATOR | Daftar klasifikasi kebutuhan dan pengaturan relevan                               |
| Master Unit/Bagian     | /master/unit            | ADMINISTRATOR | Data unit pemohon                                                                 |
| Pengguna & Hak Akses   | /master/pengguna        | ADMINISTRATOR | Akun, role dan status aktif                                                       |

Master tambahan dibuat hanya setelah kebutuhannya dijelaskan. Menu Kriteria & Bobot tetap tersendiri, tidak digabung dengan master jenis transaksi. Konfigurasi menu, route dan izin sebaiknya terpusat. Sediakan route login, halaman akses ditolak, dan halaman tidak ditemukan.

## 7. Gambaran pengajuan dan alur

Rencana isian pengajuan: nama kebutuhan, jenis transaksi, nominal, tanggal dibutuhkan, kegiatan terkait, dampak penundaan dan alasannya, kondisi pengganti dan alasannya, serta lampiran opsional.

Rencana lima kriteria:

| Kode | Kriteria                                 | Sumber penilaian                                       |
| ---- | ---------------------------------------- | ------------------------------------------------------ |
| C1   | Kepentingan jenis transaksi              | Master jenis transaksi dan rating yang disetujui       |
| C2   | Urgensi                                  | Selisih tanggal kebutuhan terhadap tanggal acuan batch |
| C3   | Dampak penundaan                         | Keterangan pemohon yang diverifikasi keuangan          |
| C4   | Nominal pengajuan                        | Nominal dengan aturan rating yang disepakati           |
| C5   | Ketiadaan pengganti sementara yang layak | Kondisi faktual yang diverifikasi keuangan             |

Alternatif keputusan adalah setiap pengajuan, bukan kategori jenis transaksi. Pemohon mengisi fakta kebutuhan, bukan bobot, persentase kepentingan kriteria, atau angka fuzzy.

Contoh urgensi awal: 0–7 hari tinggi; 8–14 hari sedang; lebih dari 14 hari rendah. Ini rancangan simulasi, belum aturan final perusahaan. Gunakan tanggal acuan batch yang sama agar perbandingan adil. Kebijakan tanggal lewat, zona waktu, dan perhitungan ulang akan dirinci saat fitur dibuat.

Asumsi awal nominal lebih besar lebih diprioritaskan perlu divalidasi sebagai kebijakan penelitian; bukan ketentuan universal. Batas nominal, rating, dan pemetaan jenis transaksi belum final.

Alur konseptual: draf → diajukan → diperiksa → dikembalikan untuk koreksi atau dinyatakan valid → dihitung prioritasnya → diputuskan oleh keuangan. Tahap prioritas, approval, penolakan dan pengajuan ulang perlu difinalkan sebelum implementasi workflow bisnis. Catatan koreksi dan histori tindakan harus dapat ditelusuri. Belum ada pencairan otomatis, pembukuan, atau integrasi ERP dalam cakupan awal.

## 8. Menu Kriteria & Bobot: kuesioner Fuzzy AHP

Menu administrator ini dirancang menyerupai kuesioner perbandingan, bukan form mengetik persentase bobot secara langsung.

Urutan konsep:

1. Administrator membuat draft model dan menentukan kriteria aktif.
2. Sistem membentuk pasangan unik sebanyak n(n−1)/2; lima kriteria menghasilkan 10 pasangan.
3. Untuk setiap pasangan, tampilkan kedua kriteria, pertanyaan mana lebih penting, dan tingkat kepentingannya. Sediakan pilihan sama penting.
4. Arah dan tingkat penilaian membentuk nilai perbandingan; nilai kebalikan diisi sistem secara resiprokal. Pasangan sama penting bernilai 1.
5. Periksa kelengkapan dan konsistensi matriks crisp. Rencana ambang CR ≤ 0,10; rumus, RI dan toleransi wajib didokumentasikan.
6. Konversi penilaian ke triangular fuzzy numbers, hitung bobot Fuzzy AHP, defuzzifikasi, dan normalisasi.
7. Tampilkan matriks, CR, rincian hitungan, dan bobot akhir dengan total mendekati 1.
8. Model yang memenuhi validasi dapat ditetapkan aktif. Model aktif tidak diedit langsung; perubahan membuat versi draft baru.

Rencana varian metode: geometric mean Buckley. Tabel skala crisp-ke-fuzzy, rumus defuzzifikasi, dan referensi metodologi harus ditetapkan/dokumentasikan sebelum mesin hitung dibuat. Jangan mencampur metode Buckley dengan Chang extent analysis. Jangan mengklaim formula tertentu sesuai skripsi tanpa mengecek dokumen yang diberikan pemilik project.

Pisahkan **bobot kriteria dari Fuzzy AHP** dengan **rating setiap pengajuan**. Rencana skor akhir adalah jumlah hasil kali bobot akhir kriteria dan rating pengajuan yang sudah dinormalisasi pada skala yang sama. Ini rancangan Fuzzy AHP untuk pembobotan, dilanjutkan agregasi rating; jangan menyebut agregasi rating sebagai proses fuzzy tersendiri.

Mesin hitung dijalankan otoritatif di backend, terpisah dari database dan UI, dapat diuji dengan contoh manual. Angka di layar adalah hasil perhitungan, bukan konstanta. Simpan snapshot model, rating, data terverifikasi dan tanggal acuan pada hasil peringkat agar hasil historis tetap dapat direproduksi.

**Bagian ini adalah arah desain untuk pengerjaan berikutnya. Tahap awal cukup menyediakan route dan penjelasan singkat; jangan membangun mesin hitung sebelum detail fiturnya dibahas.**

## 9. Struktur project

Gunakan satu repository dengan folder frontend dan backend. Susunan berikut contoh yang boleh dirapikan tanpa mengubah pemisahan tanggung jawab.

```text
frontend/
  src/
    app/                  # providers, router, konfigurasi aplikasi
    assets/
    components/           # komponen reusable
    layouts/
    features/             # auth, dashboard, pengajuan, master, dst.
    hooks/
    services/             # axios instance dan akses API
    contexts/             # sesi dan preferensi tampilan
    styles/
    utils/
backend/
  src/
    config/
    controllers/
    routes/
    middlewares/
    validators/
    services/
    repositories/
    models/
    domain/               # aturan bisnis dan mesin Fuzzy AHP murni
    utils/
    app.js                # konfigurasi Express untuk dapat diuji
    server.js             # bootstrap dan listen
  database/
    migrations/
    seeders/
  tests/
docs/
  architecture.md
  decisions.md
  progress.md
PROJECT_BRIEF.md
README.md
```

Alur backend: route → autentikasi/otorisasi/validator → controller → service → repository → Sequelize model → MariaDB. Controller menangani HTTP; service aturan bisnis dan transaksi; repository akses data; validator kontrak input; middleware lintas request. Hindari logika bisnis di route/controller dan jangan menambah generic repository berlapis tanpa kebutuhan nyata.

Gunakan satu gaya modul backend yang konsisten. Konfigurasi sequelize-cli boleh memakai .cjs bila diperlukan. Gunakan migration untuk perubahan skema; jangan memakai sync({ alter: true }) atau force pada data kerja. Seeder simulasi dijalankan eksplisit dan tidak menimpa data pengguna.

## 10. Fondasi API dan autentikasi

- Prefix API /api/v1, pagination, filter/sort whitelist, respons dan error terpusat.
- Pisahkan error validasi, belum login, akses ditolak, konflik, dan error server. Jangan mengirim stack trace ke browser.
- Endpoint awal: health, readiness/koneksi database, login, refresh, logout, dan profil sesi.
- JWT akses berumur pendek, disimpan di memori frontend. Refresh token disimpan sebagai cookie HttpOnly; flag Secure pada HTTPS dan SameSite sesuai topologi deployment.
- Simpan hash refresh token/session di database untuk rotasi, deteksi reuse, dan pencabutan ketika logout. Refresh harus single-flight di frontend dan tidak mengulang request tanpa batas.
- Batasi algoritma JWT yang diterima, validasi expiry dan konfigurasi issuer/audience. Secret dari environment, bukan source code. Jangan menyimpan password, access token, atau refresh token di localStorage.
- Untuk endpoint berbasis cookie, gunakan kebijakan CSRF yang sesuai: pemeriksaan origin dan token CSRF bila topologi membutuhkan. CORS allowlist dan credentials harus selaras.
- Hash password dengan bcrypt; validasi panjang byte password agar tidak mengalami pemotongan diam-diam. Rate limit autentikasi, logging tanpa kredensial.
- Middleware memeriksa role, status aktif akun dan kepemilikan data. Backend tidak mempercayai userId/role dari body request.
- Gunakan transaksi database untuk operasi bisnis yang harus atomik. Nilai uang disimpan dalam DECIMAL dan diperlakukan konsisten saat serialisasi.
- .env.example lengkap tanpa secret; .env, lampiran dan file privat tidak masuk git. ENV frontend tidak boleh berisi secret backend.
- Lampiran belum perlu dikerjakan. Ketika dikerjakan, wajib validasi ukuran/jenis/isi, nama aman dan akses melalui endpoint terotorisasi.

## 11. Tahap pertama yang diminta ke Codex

Bangun fondasi yang benar-benar bisa dijalankan:

1. Periksa workspace dan environment; pertahankan kode yang sudah ada dan jangan menimpa perubahan pengguna.
2. Dokumentasikan paket/versi kompatibel lalu buat frontend dan backend.
3. Siapkan MariaDB, model/migration pengguna, role dan sesi refresh, serta seeder akun simulasi tiga role. Kredensial demo diberikan melalui environment dan hanya untuk lokal.
4. Implementasikan login, refresh, logout, profil sesi dan otorisasi role.
5. Buat layout, route/menu sesuai role, dashboard sederhana, serta panel tema, dark/light/system dan skala.
6. Halaman fitur bisnis lain berupa kerangka yang menyebutkan bahwa detailnya akan dikembangkan. Jangan membuat tombol yang mengaku menyimpan/menyetujui data jika API belum tersedia. Jangan menampilkan peringkat palsu sebagai hasil hitung.
7. Tambahkan README, .env.example, script dev/build/migrate/seed, dokumentasi keputusan dan progress.
8. Jalankan lint, build frontend dan pengujian auth/API yang relevan. Uji endpoint otorisasi dan sesi, bukan hanya tampilan login.

Jika MariaDB lokal belum tersedia, tetap sediakan migration dan konfigurasi yang benar, laporkan pengujian yang terhalang. Jangan mengganti database ke SQLite atau mengklaim uji database berhasil.

Selesai fondasi, tunggu arahan fitur berikutnya. Jangan mengembangkan seluruh workflow, database penilaian, formula rating, mesin Fuzzy AHP, export, notifikasi, ataupun integrasi eksternal berdasarkan asumsi sendiri.

## 12. Kriteria selesai tahap pertama

- Instalasi bersih dapat direproduksi dari README dan lockfile.
- Frontend/backend dapat dijalankan dengan perintah terdokumentasi; jika layanan database tidak tersedia, keterbatasan dijelaskan.
- Dengan MariaDB aktif, tiga role simulasi bisa login, refresh sesi, membuka menu sesuai izin, dan logout.
- API menolak akses role yang tidak berwenang dan sesi yang telah dicabut.
- Preferensi tema/mode/skala berfungsi dan bertahan saat reload; responsive layout dapat digunakan pada layar kecil.
- Menu bisnis sudah tersedia sebagai kerangka tanpa transaksi atau hitungan yang dibuat-buat.
- Migration/seeder, .env.example, README, keputusan versi, serta status pengujian tersedia.

## 13. Hal yang akan dijelaskan kemudian

Detail field, status transisi approval, kewenangan koreksi, aturan penilaian/rating, jenis transaksi, nominal, skala fuzzy, acuan metodologi, rumus final, tampilan kuesioner, dashboard, laporan dan lampiran akan ditetapkan per fitur. Jika keputusan tersebut mengubah schema atau perilaku bisnis, jangan finalkan tanpa arahan pengguna. Pilihan teknis rutin yang aman dan reversible boleh diputuskan serta dicatat.

## 14. Referensi teknis

Referensi implementasi; bukan daftar pustaka skripsi. Periksa dokumentasi untuk versi yang benar ketika memasang paket.

- React: https://react.dev/
- Vite: https://vite.dev/guide/
- React Router: https://reactrouter.com/
- PrimeReact 10 theming: https://v10.primereact.org/theming/
- PrimeReact 10 configuration: https://v10.primereact.org/configuration/
- Tailwind CSS: https://tailwindcss.com/docs/
- Express: https://expressjs.com/
- Sequelize 6: https://sequelize.org/docs/v6/
- Driver MariaDB Sequelize: https://sequelize.org/docs/v6/other-topics/dialect-specific-things/

## 15. Prompt awal untuk ditempel ke Codex VS Code

```text
Baca PROJECT_BRIEF.md di root folder project ini sebagai acuan utama.

Saya ingin membangun aplikasi skripsi SPK prioritas pengajuan dana kas kecil
pada PT Rajasa Group menggunakan React JS + Vite, Tailwind CSS,
React Router DOM, PrimeReact, Node.js + Express, MariaDB, Sequelize dan JWT.

Periksa isi workspace terlebih dahulu. Pertahankan file dan perubahan
pengguna yang sudah ada. Verifikasi versi dan peerDependencies paket;
jangan mengatasi konflik dengan --force atau --legacy-peer-deps.

Kerjakan hanya TAHAP PERTAMA pada bagian 11–12 PROJECT_BRIEF.md:
- Fondasi frontend/backend yang rapi dan dapat dijalankan.
- Migration, model dan seeder simulasi pengguna, role dan sesi.
- Login, refresh, logout, profil sesi dan otorisasi API.
- Layout dashboard responsive, sidebar dan routing sesuai role.
- Pengaturan tema, light/dark/system dan skala UI yang persisten.
- Kerangka route untuk Pengajuan Saya, Monitoring Pengajuan,
  Approval & Koreksi, Prioritas Pengajuan, Kriteria & Bobot,
  serta master data yang dipisahkan.

Pakai struktur backend routes, middlewares, validators, controllers,
services, repositories, models dan domain. Logika bisnis ditempatkan
pada service/domain, bukan route atau komponen React.

Detail setiap fitur bisnis akan saya jelaskan ketika fitur itu dikerjakan.
Jangan mengimplementasikan workflow approval, aturan rating atau mesin
Fuzzy AHP secara penuh sekarang. Menu Kriteria & Bobot nantinya memakai
kuesioner perbandingan berpasangan; pemohon tidak menginput bobot.

Buat rencana singkat lalu langsung implementasikan fondasinya. Pilihan
teknis rutin boleh diputuskan dan dicatat; tanyakan hanya keputusan bisnis
penting yang benar-benar menghalangi tahap ini.

Jalankan lint, build dan pengujian penting yang dapat dijalankan.
Jika MariaDB belum tersedia, jangan menggantinya dengan database lain;
jelaskan bagian yang belum dapat diuji dan langkah menjalankannya.

Lengkapi README, .env.example, lockfile, migration, seeder,
docs/architecture.md, docs/decisions.md dan docs/progress.md.
Akhiri dengan ringkasan hasil, cara menjalankan, hasil verifikasi dan
hal yang masih menunggu penjelasan saya.
```
