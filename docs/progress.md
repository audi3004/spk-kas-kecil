# Progress tahap pertama - diperbarui 13 November 2026

## Sudah diimplementasikan

- Npm workspace frontend/backend, lockfile, runtime Node 22.17, versi kompatibel dan script dev/build/lint/format/test/migrate/seed.
- React/Vite, PrimeReact 10 styled mode, Tailwind 3 tanpa preflight, routing/menu terpusat, guard sesi/role, login, dashboard sesuai role, 403/404.
- Topbar, profil/keluar, breadcrumb, sidebar yang dapat diperkecil dan drawer mobile. Kerangka seluruh menu bisnis sesuai brief tanpa tombol transaksi atau hasil hitung buatan.
- Appearance Context: biru/hijau, light/dark/system dengan listener perubahan sistem, skala rem 14/16/18px, reset dan persistence localStorage tervalidasi. Theme CSS lokal dipertahankan sampai stylesheet pengganti selesai dimuat.
- Express dengan struktur route/middleware/validator/controller/service/repository/model/domain, respons/error terpusat, validator pagination dan whitelist query untuk fitur mendatang.
- Schema role, user, refresh session; migration dan seeder opt-in tiga akun simulasi dari environment, tanpa menimpa akun lama.
- Login, refresh single-flight frontend, rotasi hash refresh dengan row lock backend, reuse revocation, logout, profil dan pemeriksaan role/status aktif/sesi pada API. Helper kepemilikan disediakan; belum ada record bisnis untuk diterapkan.
- CORS allowlist, Origin wajib pada POST auth, cookie HttpOnly, JWT HS256 issuer/audience/expiry/type, bcrypt dan batas 72 byte, rate limit login/refresh, helmet dan redaksi logging. Error internal disanitasi.
- README, contoh environment per aplikasi, arsitektur dan keputusan versi. .env lokal dengan secret/password demo acak dibuat tanpa menampilkan nilainya; tetap tidak dilacak git. Koneksi lokal sudah disesuaikan ke localhost/prikas_db, root tanpa password sesuai arahan pengguna; seeder tetap dinonaktifkan secara default di file.

## Hasil verifikasi

| Pemeriksaan                              | Hasil                                                                 |
| ---------------------------------------- | --------------------------------------------------------------------- |
| npm install tanpa force/legacy-peer-deps | Lulus                                                                 |
| npm ci dari lockfile final               | Lulus                                                                 |
| npm run lint                             | Lulus                                                                 |
| npm test                                 | 14 tes lulus, 2 file                                                  |
| npm run build                            | Lulus, keempat stylesheet tema dan font lokal terkemas                |
| npm run format:check                     | Lulus                                                                 |
| npm run dev                              | Vite 5173 dan API 3000 berhasil startup                               |
| HTTP frontend dan health langsung/proxy  | 200                                                                   |
| Profil tanpa access token                | 401                                                                   |
| Readiness dengan prikas_db               | 200, koneksi MariaDB siap                                             |
| npm run migrate                          | Lulus pada prikas_db; rerun tidak menjalankan ulang migration         |
| npm run test:db -w backend               | Lulus pada MariaDB 12.3.2: login tiga role, rotasi, reuse, pencabutan |
| Seeder pada MariaDB                      | Lulus: 3 role dan 3 akun simulasi, tanpa menimpa data lama            |
| Browser visual/viewport/keyboard/overlay | Belum terverifikasi: browser access host unavailable                  |
| npm audit                                | 6 moderat, 0 tinggi/kritis; rinci di decisions.md                     |

Tes otomatis menggunakan service nyata, middleware dan HTTP Express/Supertest dengan repository test in-memory. Mencakup tiga role, penolakan lintas role, profil, kredensial/validasi, Origin, rotasi/reuse, pencabutan logout, status akun, expiry, issuer/audience/algoritma, kepemilikan, rate limit, JSON rusak, sanitasi error serta whitelist/pagination. Selain tes repository tersebut, test:db telah lulus pada MariaDB nyata. Smoke test HTTP dengan repository MariaDB juga lulus untuk readiness, login/profil, izin 200/403 tiga role, logout, dan penolakan access token setelah pencabutan. Relasi users.role_code ke roles dan refresh_sessions.user_id ke users telah diperiksa. Semua sesi yang dibuat pengujian dibersihkan; akun simulasi tetap tersedia.

## Yang masih perlu diselesaikan untuk verifikasi penuh

Uji login ketiga role, refresh/reload/logout melalui browser dan coba URL role lain. Uji panel tema beserta Dropdown/Dialog/Toast/focus/kontras pada light/dark, sistem dan skala, drawer pada 390px serta desktop. DataTable/kalender belum dipakai karena fitur bisnisnya belum tersedia; pemeriksaan komponen tersebut dilakukan ketika fitur terkait dibangun.

Kriteria selesai tahap pertama belum dapat diklaim terverifikasi penuh sampai pemeriksaan UI tersebut selesai. Integrasi database telah berhasil pada 13 November 2026. Implementasi fondasi tersedia; tidak ada workflow approval, aturan rating, schema penilaian, mesin Fuzzy AHP, export, upload, atau integrasi eksternal. Detail fitur berikutnya menunggu arahan pemilik proyek.

## Penamaan aplikasi

Nama aplikasi disesuaikan menjadi PRIKAS pada judul browser, halaman login, logo huruf P, sidebar desktop/mobile, topbar, footer, README, dan metadata npm. Identitas perusahaan tetap PT Rajasa Group.

## Fitur pertama: Master Divisi/Bagian

Menu Master Unit/Bagian diubah menjadi Master Divisi/Bagian dengan route `/master/divisi-bagian`; URL lama dialihkan. Implementasi sudah mencakup tabel PrimeReact dengan pencarian, sorting, pagination server, form tambah/ubah (kode, nama, keterangan opsional), validasi error, loading/empty state, Toast dan konfirmasi hapus. Belum dilakukan pemeriksaan visual browser untuk halaman baru ini.

Migration `202611130001-divisions.cjs` telah berhasil dijalankan di prikas_db. Lapisan validator/controller/service/repository/model dan API CRUD `/api/v1/divisions` tersedia hanya bagi Administrator. Kode unik dilindungi database dan konflik mengembalikan 409. Master dimulai kosong; data uji dibersihkan.

Verifikasi fitur: 14 tes auth/API regresi lulus; 2 tes integrasi MariaDB lulus (sesi tiga role dan CRUD HTTP beserta validasi/izin). Lint, build frontend dan pemeriksaan format dijalankan. Dokumentasi kontrak API tersedia di api-divisions.md. Detail workflow, penilaian, dan master lain tetap menunggu arahan pengguna.

## Perbaikan perintah seeder divisi/bagian

Perintah seed:divisions kini memakai runner yang memeriksa riwayat SequelizeData sebelum memanggil CLI. Seeder yang sudah tercatat dilewati dengan exit code 0, sehingga tidak muncul error Migration is not pending. Eksekusi pertama tetap melalui sequelize-cli agar riwayat tersimpan. Riwayat dan data existing tidak dihapus atau diubah. Pengujian ulang dilakukan melalui perintah npm yang sama seperti yang digunakan pengguna.

## Penyesuaian bagian asli perusahaan

Data seed disesuaikan menjadi Award Ceremony, Publishing, Assessment, Publication, Networking Event, dan Conference. Publishing dan Publication tetap terpisah, keterangan kosong tanpa asumsi tambahan. Seeder koreksi baru menjaga riwayat seeder lama, membersihkan hanya contoh umum yang belum diubah, dan mempertahankan data pengguna. Runner seed:divisions memproses kedua versi dan tetap aman dijalankan ulang.

## Master Jenis Transaksi dan referensi kepentingan

Sudah diimplementasikan: referensi lima tingkat kepentingan tetap tanpa menu CRUD; master jenis transaksi per bagian dengan kode unik, nama, contoh penggunaan dan tingkat kepentingan; tabel PrimeReact dengan pencarian/filter/sort/pagination, dialog tambah/ubah, konfirmasi hapus, loading/error/empty state, serta dropdown kepentingan beserta keterangannya.

API CRUD Administrator `/api/v1/transaction-types`, pilihan `/options`, dan referensi baca saja `/api/v1/importance-levels` sudah tersedia. Migration `202611130002-transaction-types.cjs` berhasil membuat tabel importance_levels dan transaction_types pada prikas_db. Foreign key membatasi penghapusan bagian yang dipakai. Seeder 202611130004 mengisi lima skala dan 24 transaksi sesuai daftar pengguna, dengan Publishing dan Publication terpisah. Runner bersama menjaga riwayat dan melewati seed yang sudah dijalankan. Tidak ada dependensi baru atau perubahan mesin Fuzzy AHP.

Verifikasi: lint lulus; build frontend lulus; 14 tes auth/API regresi lulus; 3 tes integrasi MariaDB lulus, mencakup CRUD kedua master, validasi, relasi dan izin. Semua 24 nama, bagian, contoh dan skala dicocokkan dengan sumber data pengguna; seed ulang menjaga data tetap sama. Fixture/sesi uji dibersihkan. Pemeriksaan visual interaktif halaman baru belum dilakukan.

Dokumentasi kontrak tersedia di api-transaction-types.md; README memuat command migrate dan seed:transaction-types.

## Pengaturan empat rating kriteria

Menu/API Administrator untuk nominal C4, dampak C3, ketiadaan pengganti C5, dan waktu C2 telah dibuat. Empat katalog sistem tersedia, namun daftar kondisi/rating tetap kosong karena belum ada kebijakan awal yang diberikan. C2 menyediakan pilihan dasar waktu tanpa default. Pengaturan rating terpisah dari C1 dan pembobotan Fuzzy AHP; tidak ada mesin skor atau aktivasi model.

Migration rating_criteria/rating_rules berhasil di prikas_db. Rentang disimpan DECIMAL(18,2), divalidasi presisi dengan BigInt, tanpa gap/overlap, mulai dari nol dan berujung tanpa batas. Kategori tanpa bound; rating angka bulat 1-5. Simpan atomik dengan row lock, revisi optimistis, validasi kepemilikan ID rule, dan identitas pengubah dari token. UI mendukung tambah/hapus kondisi, penjelasan, validasi per kolom, konfirmasi membuang perubahan dan simpan yang benar-benar terhubung API.

Verifikasi: 28 tes unit/auth/API dan 4 tes integrasi MariaDB lulus; lint dan build lulus. Perubahan konfigurasi uji selalu di-rollback sehingga tidak meninggalkan rating buatan. Pemeriksaan visual browser belum dilakukan. Aturan nominal/kondisi dan kebijakan waktu aktual masih perlu ditetapkan Administrator/pemilik proyek; contoh format rentang tidak diaktifkan sebagai kebijakan.

## Seed simulasi rating disetujui

Pemilik proyek menyetujui usulan 14 kondisi sebagai data awal simulasi: C2 urgensi 3 rentang (rating 5/3/1, basis NEED_DATE), C3 dampak 3 kondisi (1/3/5), C4 nominal 5 rentang (1-5), C5 pengganti 3 kondisi (1/3/5). Setiap keterangan ditandai simulasi. Hanya rentang urgensi berasal langsung dari brief; aturan tambahan disetujui untuk simulasi, bukan kebijakan perusahaan final.

Seed dipindahkan dari folder pending ke seeders dan data ke database/data; tersedia perintah seed:rating-criteria. Penulisan transaksional, hanya mengisi kriteria yang belum pernah diubah, menjaga revisi, serta tidak mengubah master C1 atau bobot Fuzzy AHP. Runner riwayat mencegah error seed yang sudah dijalankan.

Hasil penerapan seed: 14 kondisi tersimpan (C2: 3, C3: 3, C4: 5, C5: 3), basis C2 NEED_DATE. Seluruh nama/rating/rentang/keterangan diverifikasi; rerun runner dan fungsi seed tidak mengubah ID, isi, revisi, atau timestamp. Lint, format, serta tes integrasi API kriteria setelah seed lulus.

## Kriteria & Bobot Fuzzy AHP

Implementasi kuesioner Administrator untuk 2-5 kriteria; pemilihan subset, pertanyaan unik otomatis, arah/intensitas, sama penting, draft parsial, hitung backend, CR crisp, geometric mean Buckley TFN, centroid dan bobot normal. Tabel TFN, RI, rumus, toleransi dan referensi ditetapkan dalam fuzzy-ahp-method.md sebelum mesin dibuat. Tabel merupakan pilihan implementasi PRIKAS, belum diklaim identik dengan dokumen skripsi yang tidak diberikan.

Model memiliki nomor versi, revisi, snapshot kriteria/jawaban/hasil/profil, status DRAFT/ACTIVE/INACTIVE dan audit pembuat/pengubah/tanggal. Maksimal satu aktif dengan lock singleton, aktivasi menghitung ulang dan menolak CR >0.10; published model immutable termasuk setelah nonaktif; perubahan melalui clone draft. Tidak ada seed jawaban atau bobot otomatis. Migration weight_models/weight_model_state berhasil di prikas_db.

Verifikasi: 44 tes unit/auth/API lulus; 5 tes integrasi MariaDB lulus. Pembanding manual, matriks konsisten dan tidak konsisten, resiprokal, validasi, otorisasi, lifecycle versi/aktivasi/immutability diuji. Model/state tes selalu di-rollback; sesi uji dibersihkan. Build dan lint lulus. Pemeriksaan visual browser dicoba tetapi terhalang browser access host unavailable. Uji beban kontensi multi-proses belum dilakukan. Belum ada penghitungan rating/peringkat pengajuan atau workflow approval.

## Default model kriteria dan hapus draft

Lima kriteria default dicocokkan dengan brief; nama C2 Urgensi dan C5 Ketiadaan Pengganti Sementara yang Layak diperjelas. Karena tidak ada jawaban/bobot default di brief, sesuai izin pengguna ditambahkan contoh simulasi dengan C2/C3 diutamakan, disusul C1/C5, lalu C4. Sepuluh jawaban menghasilkan CR 0 dan bobot dihitung mesin; seed membuat Model Awal PRIKAS (Simulasi) sebagai Draft tanpa mengganti model Test existing atau mengaktifkan model. Tersedia seed:weight-model dan tombol UI Gunakan Contoh Awal untuk subset kriteria.

DELETE model dengan revision ditambahkan hanya untuk DRAFT yang belum pernah aktif. Pemeriksaan row/state lock, revisi dan child reference; migration parent_id FK RESTRICT melindungi clone/delete. UI menyediakan tombol Hapus Draft di daftar/detail dan konfirmasi permanen. Published aktif/nonaktif tidak dapat dihapus.

Verifikasi: 45 tes unit/auth/API dan 5 tes integrasi MariaDB lulus, termasuk default konsisten, draft leaf, revisi/body invalid, referensi turunan, role dan penolakan published. Lint dan build lulus. Model default diperiksa tetap Draft, existing dipertahankan, dan model aktif tetap kosong. Pemeriksaan visual browser belum dilakukan untuk perubahan ini.

## Login username dan Superadmin - 16 November 2026

Frontend/backend kini memakai username, tidak menerima email sebagai field login; profil/menu profil menampilkan username. Migration menambah username unik dengan backfill akun lama dan menjadikan email kontak opsional. Bootstrap lokal membuat Superadmin sebagai ADMINISTRATOR dengan password dari .env, menyimpan hash bcrypt, serta menonaktifkan tiga akun demo dan mencabut sesi mereka tanpa menghapus referensi historis. Seeder demo lama dihentikan; tersedia seed:superadmin yang aman dipanggil ulang.

Tes auth diubah ke username, mencakup kapitalisasi/spasi, penolakan email, format username dan batas byte UTF-8 password. Tes integrasi tiga role menggunakan fixture akun sementara dengan kredensial acak, lalu membersihkan sesi dan akun; tidak lagi bergantung pada akun demo aplikasi.

Hasil verifikasi perubahan username: lint, format, build, 46 tes unit/auth/API dan 5 tes integrasi MariaDB lulus. Akun Superadmin diverifikasi login username, hash bcrypt, refresh, akses Administrator dan logout. Setelah cleanup fixture, hanya Superadmin aktif; tiga akun demo nonaktif. Rerun seed:superadmin lulus tanpa mengubah akun. Pemeriksaan visual browser belum dilakukan pada perubahan login ini.

## Pengguna & Hak Akses

Menu Administrator sudah berisi tabel akun, pencarian/filter/sort/pagination, tambah/ubah username dan nama, pemilihan tiga role beserta ringkasan menu, status aktif/nonaktif, dan reset password. Konfirmasi perubahan akses/status/reset, validasi error, password confirmation dan pembersihan state password tersedia. Profil sendiri diperbarui sesudah perubahan nama; pencabutan sesi sendiri mengarahkan ke login.

API /users, /users/options, /users/:id dan /users/:id/reset-password memakai role Administrator, validator strict, sanitasi respons dan bcrypt 12. Mutasi serial melalui lock role, aktor diperiksa ulang, revisi mencegah lost update, role/status sendiri dilindungi. Perubahan akses dan password mencabut sesi. Login menolak snapshot password/revisi yang sudah berubah sebelum insert sesi; refresh menggunakan transaksi yang sama untuk membaca pengguna. Migration user revision diterapkan tanpa mengubah akun existing atau membuat akun contoh.

Verifikasi: 50 tes unit/auth/API dan 6 tes integrasi MariaDB lulus, meliputi pembuatan/login akun, role/status/reset/username, privasi hash, invalidasi sesi, proteksi diri, validasi, duplikat dan konflik revisi. Semua fixture/sesi uji dibersihkan. Lint dan build lulus; pemeriksaan visual browser belum dilakukan.

## Port backend 5000

Port backend lokal dan default diubah ke 5000. Proxy development frontend meneruskan /api ke http://127.0.0.1:5000; URL frontend tetap /api/v1 agar cookie same-origin. Restart proses development setelah perubahan konfigurasi.

## Permohonan dan seluruh menu Administrator - 16 November 2026

Administrator dapat mengakses seluruh menu, termasuk Permohonan, Monitoring, Approval & Koreksi dan Prioritas. Metadata role diselaraskan dengan sidebar/dashboard/routing. Permohonan memiliki tabel pencarian/status/pagination/sort, form responsif, detail, tambah/edit/hapus draf sendiri dan ajukan. Monitoring Administrator/Keuangan membaca lintas pemohon. Approval dan Prioritas tetap kerangka.

Migration 202611160003-requests berhasil diterapkan di prikas_db. API /requests mengikuti validator/controller/service/repository/model, dengan field wajib sesuai brief, identitas pemohon dari sesi, relasi bagian/jenis transaksi, DECIMAL(18,2), DATEONLY, revisi dan row lock. Setelah SUBMITTED, edit/hapus/ajukan ulang ditolak. Record pengguna lain tidak dapat diubah oleh Administrator. Driver MariaDB dikonfigurasi agar DECIMAL tidak dibulatkan; form dan format rupiah memakai string/BigInt. Tidak ada dependensi atau seed permohonan baru.

Verifikasi: 53 tes unit/API dan 7 integrasi MariaDB lulus; lint, format dan build frontend lulus. Fixture sementara dibersihkan. Pemeriksaan visual browser belum dilakukan. Lampiran, approval/koreksi, histori keputusan, rating dan peringkat pengajuan menunggu rincian fitur.

## Persiapan approval - menunggu pilihan alur

Antrean Approval & Koreksi, pencarian, pagination/sort, detail kebutuhan dan komponen riwayat tersedia. Migration request_events diterapkan; submit dicatat dengan snapshot dan identitas aktor secara atomik. Data lama tanpa riwayat tidak direkayasa. Detail Permohonan/Monitoring menampilkan riwayat yang sama. Tindakan keputusan approval/koreksi belum diimplementasikan karena pertanyaan alur dan role pengambil keputusan masih menunggu jawaban pemilik proyek, sesuai batasan brief bagian 7 dan 13.

## Approval selesai sesuai arahan lanjutan

Administrator dan Keuangan kini dapat memverifikasi, mengubah dampak/kondisi pengganti, mengembalikan untuk koreksi, menyetujui atau menolak. Pemohon dapat memperbaiki RETURNED dan mengajukan ulang; catatan koreksi tampil di detail dan form perbaikan. Semua status tampil konsisten pada Permohonan/Monitoring/Approval. Formulir pemeriksaan memiliki catatan wajib, konfirmasi tindakan, proteksi konflik, dan verifikasi ulang setelah fakta valid berubah. Audit menyimpan aktor, waktu, revisi serta snapshot fakta sebelum/sesudah; penulisan audit gagal me-rollback mutasi.

Tidak ada migration tambahan untuk status karena STRING(16) mencukupi; tabel audit sudah diterapkan pada tahap persiapan. Tidak ada seed keputusan atau data uji permanen. 56 tes unit/API dan 8 integrasi MariaDB lulus, termasuk approval Administrator/Keuangan, perubahan fakta, koreksi/pengajuan ulang, pembatasan field, konflik keputusan dan rollback audit. Lint dan build lulus; pemeriksaan visual browser belum dilakukan. Rating/peringkat pengajuan dan pencairan tetap belum termasuk.

## Master dan dropdown kondisi - 17 November 2026

Menu Master Dampak & Pengganti menyediakan konfigurasi C3/C5 yang sama dengan Aturan Rating Kriteria, termasuk nama, keterangan, rating, tambah/hapus dan status aktif. Permohonan serta Approval memakai dropdown pilihan aktif; pemeriksa dapat mengubah pilihan, dengan aturan verifikasi ulang dan riwayat tetap berlaku. Rating snapshot ditampilkan pada detail Monitoring/Approval dan audit. Migration request-condition-choices telah diterapkan tanpa mengubah teks/keputusan lama. Tidak ada paket baru atau seed master ganda.

Pengujian: 56 tes unit/API dan 9 integrasi MariaDB lulus. Integrasi baru memeriksa kategori salah/nonaktif, pemalsuan rating/snapshot, perubahan/penghapusan master tanpa mengubah historis, dan pemrosesan data lama. Suite database memakai file concurrency 1 untuk mengisolasi penggunaan master bersama. Lint/build lulus; pemeriksaan visual browser belum dilakukan. Dokumentasi README, kontrak API, arsitektur dan keputusan diperbarui.

## Daftar Permohonan terpadu - 21 November 2026

Monitoring Pengajuan dihapus dari menu, akses cepat dan metadata role. Fungsi pemantauan digabung di Permohonan: Administrator/Keuangan melihat seluruh pemohon, Pemohon melihat miliknya. Administrator dapat membuat dan memutasi record sendiri; aksi record pengguna lain tetap tidak tersedia dan ditolak API. Route monitoring lama dialihkan ke Permohonan. Tidak ada migration atau perubahan workflow approval.

## Perbaikan pemulihan sesi dan redirect menu

Fungsi canAccess/firstMenuPath kini aman ketika profil masih null saat refresh atau sesudah logout. Redirect halaman awal dipindahkan ke komponen HomeRedirect di bawah Guard sehingga baru dihitung setelah sesi selesai dipulihkan. Tanpa pengguna menuju login; pengguna tanpa izin tetap menuju akses ditolak. Pengujian regresi mencakup profil null/undefined, izin yang belum tersedia, logout, dan role khusus tanpa menu dashboard.

## Approval Checker/Approver

Tahap CHECKER/APPROVER/NONE dapat dipilih pada Master Hak Akses dan terlihat saat penetapan pengguna. Checker saja dapat koreksi dan verifikasi; Approver membaca kriteria dan mengambil keputusan pada VERIFIED. API menolak payload perubahan kriteria dari Approver dan menolak keputusan dari Checker. Audit tahap dan aktor berbeda dilindungi transaksi/revisi. Migration checker-approver diterapkan dengan pencabutan sesi role berizin approval, tanpa mengubah data/keputusan historis.

Verifikasi mencakup penolakan lintas tahap, payload keputusan read-only, checker/approver berbeda, koreksi ulang, konflik dua keputusan dan rollback audit. Dokumentasi alur dan hak akses diperbarui. Pemeriksaan visual belum dilakukan.

## Dashboard informatif

Dashboard nyata tersedia melalui GET /dashboard dengan scope sesi, agregat status/nominal, antrean sesuai Checker/Approver/pemohon, deadline, tren enam bulan dan ringkasan per bagian. Kesiapan model/aturan, pengguna dan role mengikuti izin masing-masing. Tautan dashboard membuka filter/detail Permohonan atau Approval, tanpa melewati otorisasi. Tampilan responsif memiliki loading/error/empty state dan timestamp pembaruan. Dashboard dimuat sebagai chunk terpisah.

Pengujian mencakup nominal besar presisi, tanggal Jakarta, batas 7 hari dan bulan UTC, scope/kebocoran data, antrean pemohon pada scope ALL, serta indikator konfigurasi berizin. Tidak ada migration/seed/dependensi tambahan, perhitungan prioritas palsu, saldo kas atau pencairan. Pemeriksaan visual browser belum dilakukan.

## Prioritas Pengajuan

Halaman Keuangan menyediakan filter bagian/jenis/tanggal kebutuhan/pencarian, acuan bersama, kebijakan tanggal lewat, perhitungan backend, skor/rank, rincian bobot-rating-kontribusi, kandidat excluded dengan alasan, dan riwayat immutable. Hanya VERIFIED dengan bukti Checker terbaru yang layak diperingkat. Bobot dihitung dari model aktif melalui mesin Fuzzy AHP yang sudah ada; skor merupakan agregasi rating/5. Snapshot mencakup model, aturan, data dan filter. Migration priority-batches telah diterapkan; tidak ada dependensi atau seed bisnis baru. Model aktif pengguna tidak diubah oleh implementasi atau pengujian.

Pengujian meliputi perhitungan manual 84%/52%, seri 1/1/3, batas nominal/hari, kebijakan tanggal lewat, filter, otorisasi, konfigurasi belum siap dan histori tetap setelah data berubah. Fixture integrasi memakai transaksi rollback. Pemeriksaan visual browser belum dilakukan.

## 3 Desember 2026 - TFN sesuai tabel proyek

- Profil Buckley v2 memakai sembilan TFN persis dari pemilik proyek, termasuk upper 10/11; reciprocal tetap (1/u,1/m,1/l).
- Migration hanya meningkatkan Draft yang belum pernah aktif, mempertahankan jawaban dan menghapus cache hasil; model historis dan snapshot peringkat tetap utuh.
- Referensi skala frontend mengikuti profil hasil model, dan model historis perlu disalin sebelum menggunakan skala terbaru. Dokumentasi langkah kode dan contoh numerik diperbarui.

## 9 Desember 2026 - Koreksi cakupan reset

Master yang terhapus pada reset sebelumnya dipulihkan dari cadangan 7 Desember: divisi, tingkat kepentingan, jenis transaksi, kriteria/rating, hak akses dan pengguna. Reset selanjutnya hanya menghapus transaksi/audit/prioritas/sesi serta mengembalikan bobot simulasi TFN v2 berstatus Draft. Ditambahkan akun Keuangan dan enam akun Pemohon dengan nama masing-masing divisi. Akun/password lama tetap dipertahankan. Utilitas menyediakan pratinjau, backup SQL, transaksi dan verifikasi master tidak berubah.

## 9 Desember 2026 - Pengaturan rating terpadu dan origin localhost

Aturan rating C1-C5 digabung dalam satu menu bertab; jenis transaksi berada pada C1 dan dampak/pengganti pada C3/C5. URL lama dialihkan, izin role disatukan menjadi ratings, dan dashboard memakai tautan yang sama. Data master dan bobot aktif tidak diubah. Origin development CORS ditetapkan http://localhost:5173 dan Vite menggunakan host localhost dengan port 5173 tetap.
