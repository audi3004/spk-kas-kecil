# Permohonan dana kas kecil

## Akses dan batas tahap ini

Administrator dapat melihat semua menu, membuat permohonan sendiri, dan membaca monitoring seluruh pemohon. Pemohon membuat dan membaca miliknya sendiri; Keuangan membaca monitoring/detail seluruh pemohon. Hak edit, hapus, dan ajukan selalu dibatasi pemilik record, termasuk untuk Administrator. Menu Permohonan menggunakan route `/pengajuan-saya` yang sudah ada. Menu Monitoring memakai `/monitoring-pengajuan`.

Alur: DRAFT -> SUBMITTED -> UNDER_REVIEW -> VERIFIED -> APPROVED. Pemeriksa dapat mengembalikan UNDER_REVIEW/VERIFIED menjadi RETURNED atau menolak menjadi REJECTED. Pemilik dapat memperbaiki RETURNED lalu mengajukan ulang menjadi SUBMITTED. Kewenangan mengikuti approvalStage pada hak akses: Checker memeriksa/mengoreksi, Approver mengambil keputusan. Permohonan yang disetujui/ditolak bersifat final dan terkunci; tidak ada pencairan otomatis. Semua isian wajib lengkap saat menyimpan draf. Lampiran, pemetaan rating, dan pemeringkatan pengajuan belum diterapkan.

## API /api/v1/requests

Semua endpoint memerlukan JWT sesi aktif.

| Method | Endpoint    | Keterangan                                                                             |
| ------ | ----------- | -------------------------------------------------------------------------------------- |
| GET    | /options    | Divisi dan jenis transaksi, termasuk contoh penggunaannya; baca saja untuk ketiga role |
| GET    | /           | Default scope=mine; scope=all khusus Administrator/Keuangan                            |
| GET    | /:id        | Detail sendiri untuk Pemohon, lintas pemohon untuk Administrator/Keuangan              |
| POST   | /           | Membuat draf atas nama akun login; khusus Pemohon/Administrator                        |
| PUT    | /:id        | Mengubah draf atau permohonan RETURNED milik sendiri; wajib revision terbaru           |
| DELETE | /:id        | Menghapus draf milik sendiri; body {revision}                                          |
| POST   | /:id/submit | Mengajukan draf atau mengajukan ulang RETURNED milik sendiri; body {revision}          |

GET daftar mendukung page (default 1), pageSize (default 20, maks 100), search nama kebutuhan (literal), status DRAFT/SUBMITTED/UNDER_REVIEW/RETURNED/VERIFIED/APPROVED/REJECTED, sort createdAt/name/amount/neededDate dan direction ASC/DESC. Respons daftar `{data, meta:{page,pageSize,total,totalPages}}`. Detail dan mutasi mengembalikan `{data}`; create 201, delete 204. Relasi applicant hanya memuat id/name/username.

Contoh POST (ganti UUID dengan pilihan dari /options):

```json
{
  "name": "Pencetakan sertifikat penerima penghargaan",
  "divisionId": "UUID-bagian",
  "transactionTypeId": "UUID-jenis-transaksi",
  "activity": "Award Ceremony November",
  "amount": "250000.00",
  "neededDate": "2026-11-30",
  "impactRuleId": "UUID-kondisi-C3",
  "substituteRuleId": "UUID-kondisi-C5"
}
```

PUT menggunakan isian sama ditambah `revision` integer. userId, status, skor dan field lain ditolak dari body. Identitas pemohon ditetapkan oleh sesi backend. Jenis transaksi wajib sesuai bagian. Nama maks 190 karakter, kegiatan 500, catatan pemeriksaan maksimal 2000; teks wajib diisi dan trim. Nominal positif dikirim string desimal dengan titik, maks 16 digit bilangan bulat dan 2 digit pecahan (kapasitas DECIMAL(18,2)); tampilan form menerima koma atau titik tanpa pemisah ribuan. Tanggal valid DATE, tahun 1000-9999. Tidak ada kebijakan menolak tanggal lewat sebelum aturan bisnis disepakati.

Nominal dipertahankan sebagai string pada input/API/driver; konfigurasi MariaDB memakai bigNumberStrings=true dan decimalAsNumber=false. Tampilan rupiah memformat integer dengan BigInt tanpa melewati Number. Tanggal kebutuhan DATEONLY, timestamp UTC, tampilan Asia/Jakarta.

404 untuk record tidak ada atau record pengguna lain pada operasi milik sendiri. 403 untuk role/monitoring tidak berizin, 422 untuk isian/relasi tidak valid, 409 untuk revisi usang/status terkunci. Transaksi dan row lock membuat edit/hapus/ajukan serentak aman; operasi kedua memakai revisi usang ditolak. Foreign key RESTRICT menjaga pengguna/bagian/jenis transaksi yang sudah dipakai.

## Database dan verifikasi

Migration `202611160003-requests.cjs` menambah tabel requests dan indeks pemilik/status/tanggal pembuatan. Jalankan `npm run migrate -w backend` dari root sebelum startup. Tidak ada seed permohonan fiktif pada database kerja.

`npm run test:db -w backend` menguji HTTP nyata pada MariaDB: tiga role, kepemilikan, opsi, relasi bagian, nominal besar/desimal kecil, tanggal tidak valid, pagination/sort, konflik revisi/edit serentak, penguncian setelah diajukan, tambah/edit/hapus draf Administrator dan monitoring. Record dan akun fixture dibersihkan sesudah tes. `npm test` mencakup kontrak validasi. Pemeriksaan visual browser belum dilakukan.

## Approval dan riwayat

Migration `202611160004-request-events.cjs` menambahkan request_events. Setiap pengajuan baru mencatat event SUBMIT dengan pemohon, role, waktu UTC, revisi serta snapshot fakta kebutuhan; penulisan event dan perubahan status berada dalam transaksi yang sama. Detail mengembalikan history berurutan menurut revisi. Riwayat tidak mempunyai endpoint edit/hapus. Request dan aktor memakai foreign key RESTRICT. Data lama tidak diberi riwayat buatan.

Halaman Approval & Koreksi menyediakan filter semua status selain DRAFT. GET daftar menerima `view=approval` (hanya Administrator/Keuangan), memaksa lingkup seluruh pemohon dan mengecualikan draf; filter DRAFT di view ini ditolak. Filter default UI adalah SUBMITTED, sehingga permohonan yang mulai diperiksa dapat ditemukan dengan memilih Sedang diperiksa atau mengosongkan filter.

### POST /:id/review

Khusus pemilik menu approvals dengan tahap yang sesuai tindakan. Body strict berisi `action`, `revision` dan `note`; catatan wajib 1-2000 karakter setelah trim untuk semua tindakan kecuali START_REVIEW. impactRuleId/substituteRuleId berupa UUID pilihan C3/C5, opsional pada review dan hanya diterima selain START_REVIEW. Teks bebas impact/substitute dan rating kiriman client ditolak. Nominal, userId, role, status, tanggal dan atribut lain ditolak pada endpoint pemeriksaan.

| action        | Status awal             | Status akhir | Keterangan                                                      |
| ------------- | ----------------------- | ------------ | --------------------------------------------------------------- |
| START_REVIEW  | SUBMITTED               | UNDER_REVIEW | Mulai pemeriksaan secara eksplisit                              |
| UPDATE_REVIEW | UNDER_REVIEW / VERIFIED | UNDER_REVIEW | Simpan perubahan impact/substitute; minimal satu fakta berubah  |
| VERIFY        | UNDER_REVIEW            | VERIFIED     | Nyatakan fakta valid, dapat menyimpan perubahan fakta sekaligus |
| RETURN        | UNDER_REVIEW / VERIFIED | RETURNED     | Catatan menjelaskan koreksi yang harus dilakukan pemohon        |
| APPROVE       | VERIFIED                | APPROVED     | Fakta harus sama dengan yang terakhir diverifikasi              |
| REJECT        | UNDER_REVIEW / VERIFIED | REJECTED     | Penolakan dengan alasan, bersifat final                         |

Contoh:

```json
{
  "action": "VERIFY",
  "revision": 3,
  "note": "Kebutuhan diperiksa; kondisi pengganti diklarifikasi.",
  "impactRuleId": "UUID-kondisi-C3",
  "substituteRuleId": "UUID-kondisi-C5"
}
```

Perubahan fakta pada VERIFIED melalui UPDATE_REVIEW mengembalikan status UNDER_REVIEW; verifikasi ulang diperlukan sebelum APPROVE. APPROVE yang sekaligus mengubah fakta ditolak 409 REVERIFY_REQUIRED. Tidak ada field rating/bobot pada input pemeriksaan ini. Keputusan manual tidak menghitung prioritas atau mencairkan dana.

Endpoint mengembalikan `{data}` dengan status/revisi terbaru. Detail GET mengembalikan history berisi actorId, actorName, actorRole, waktu UTC, action, status sebelum/sesudah, revision, catatan, snapshot fakta sesudah serta snapshot.before sebelum tindakan. Identitas pemeriksa diambil dari sesi backend. Pemohon melihat catatan melalui detail/riwayat atau langsung di form perbaikan RETURNED. Simpan perbaikan menghasilkan CORRECT, lalu submit ulang menghasilkan RESUBMIT. Histori lama tetap dipertahankan; tidak ada API untuk mengubah/menghapus audit.

Mutasi dan audit satu transaksi dengan row lock serta revisi: jika pencatatan audit gagal, status/fakta ikut rollback. Jika dua pemeriksa memutuskan pada revisi yang sama, hanya satu berhasil dan satu mendapat 409. Status final tidak bisa dibuka ulang pada implementasi ini. Perubahan tabel tidak diperlukan untuk status baru karena kolom status sudah STRING(16); migration request_events tetap digunakan. Tidak ada seed keputusan atau pengajuan uji permanen.

## Pilihan dampak dan pengganti - 17 November 2026

Master tunggal tetap rating_criteria/rating_rules: C3 untuk dampak, C5 untuk ketiadaan pengganti. Menu Administrator **Master Dampak & Pengganti** (`/master/kondisi-penilaian`) merupakan editor terfokus terhadap data yang sama dengan Aturan Rating Kriteria. Tidak ada master kedua atau rating yang perlu disinkronkan manual. Administrator dapat menambah, mengubah, menghapus, memberi keterangan, rating integer 1-5, dan aktif/nonaktif. PUT /rating-criteria/:code tetap memakai revision. Field rules[].active boolean default true; C2/C4 tidak menerima rentang nonaktif agar tidak menciptakan celah.

GET /requests/options menambah impacts/substitutes berupa `{id,label,description}` yang aktif saja. Endpoint baca ini tersedia untuk akun terautentikasi, tanpa membuka hak CRUD master kepada Pemohon/Keuangan. POST/PUT request memerlukan impactRuleId dan substituteRuleId; impact/substitute string tidak lagi diterima sebagai input. Server memeriksa ID masih aktif dan berasal dari kriteria yang benar. Tidak ada pilihan default pada form; pengguna memilih kondisi faktual, tanpa menginput rating/bobot.

Server menyimpan impact/substitute sebagai label kompatibilitas/detail serta impactSelection/substituteSelection JSON berisi id, criterionCode, label, description, score dan criterionRevision. Snapshot ini tidak diperbarui otomatis saat master diedit/dihapus. ID referensi tidak diberi FK ke rating_rules karena aturan master dapat diganti/dihapus sedangkan histori harus tetap terbaca. Validitas referensi diperiksa otoritatif di service dengan shared lock pada kriteria/aturan, selaras dengan transaksi pengaturan master. Identitas/rating/snapshot tidak boleh dikirim oleh client.

Create, edit, submit/resubmit, UPDATE_REVIEW dan VERIFY mengambil snapshot dari pilihan aktif terkini. Jika pilihan dihapus/nonaktif, pengguna harus memilih ulang sebelum operasi tersebut. APPROVE terhadap VERIFIED mempertahankan snapshot yang sudah diverifikasi, termasuk apabila master berubah setelah verifikasi, dan menolak pergantian pilihan pada tindakan APPROVE. RETURN/REJECT tanpa perubahan pilihan tetap dapat dilakukan terhadap data lama. Snapshot fakta termasuk pilihan/rating disimpan pada audit sebelum/sesudah. Monitoring dan Approval menampilkan rating kategori; ini belum merupakan bobot Fuzzy AHP atau peringkat akhir.

Migration `202611170001-request-condition-choices.cjs` menambah active pada rating_rules dan empat kolom nullable request untuk ID/snapshot pilihan. Semua aturan lama aktif secara default. Teks dan keputusan historis dipertahankan, tanpa menebak pemetaan kategori dari teks lama. Data lama yang belum dikategorikan tetap dapat dibaca; draft perlu dipilih saat diedit/diajukan, dan pemeriksa wajib memilih sebelum menyatakan valid. Keputusan final lama tidak dihitung ulang. Pilihan awal memakai seed C3/C5 yang sudah tersedia (`npm run seed:rating-criteria` untuk instalasi baru, tidak menimpa konfigurasi yang diedit).

Pengujian MariaDB dijalankan per file secara berurutan karena beberapa suite mengubah master bersama dalam transaksi rollback. Fixture pilihan pengujian terpisah dan dibersihkan. Integrasi mencakup master aktif/nonaktif, kategori salah, penolakan rating client, perubahan nama/rating master, penghapusan aturan setelah dipakai, data lama tanpa pilihan, verifikasi dan audit sebelum/sesudah.

## Daftar Permohonan terpadu - 21 November 2026

Monitoring tidak lagi mempunyai menu/halaman tersendiri. Route `/pengajuan-saya` tersedia untuk ketiga role, dengan scope=mine untuk Pemohon dan scope=all untuk Administrator/Keuangan. Pengalihan `/monitoring-pengajuan` menjaga tautan lama. Administrator tetap dapat membuat serta memutasi record miliknya; tombol edit/ajukan/hapus tidak ditawarkan pada record pemohon lain. Keuangan tidak membuat/mengedit lewat form permohonan. API dan pembatasan kepemilikan tetap sama; Approval & Koreksi tetap terpisah untuk keputusan.

## Pembatasan dua tahap - 30 November 2026

`approvalStage` berasal dari database melalui sesi. START_REVIEW, UPDATE_REVIEW, RETURN dan VERIFY khusus CHECKER; APPROVE/REJECT khusus APPROVER. Menu approvals tanpa tahap hanya memberi akses baca. Mencoba tahap lain mengembalikan 403 STAGE_FORBIDDEN.

Body APPROVE/REJECT strict hanya `{action,revision,note}`; impactRuleId/substituteRuleId atau atribut kriteria lainnya ditolak 422, sekalipun nilainya sama dengan saat verifikasi. Approver tidak memperoleh dropdown koreksi di frontend. Kedua keputusan hanya dari VERIFIED, dengan audit VERIFY yang snapshot.performedAs=CHECKER. Tanpa audit tahap tersebut, keputusan mendapat 409 CHECK_REQUIRED; Checker dapat VERIFY ulang dari VERIFIED untuk data lama. Actor keputusan tidak boleh sama dengan actor VERIFY terbaru (409 SELF_APPROVAL_PROTECTED). Pemohon tetap dapat memperbaiki data miliknya ketika RETURNED.

Checker dapat mengoreksi VERIFIED melalui UPDATE_REVIEW yang mengembalikan status UNDER_REVIEW. Hasil baru perlu VERIFY ulang sebelum Approver mengambil keputusan. Semua tindakan tetap dikunci per request dan revision sehingga perubahan/keputusan serentak tidak dapat menimpa diam-diam. Audit menambahkan snapshot.performedAs CHECKER/APPROVER; histori lama tidak direkayasa. Tidak ada jenjang tambahan setelah Approver, pencairan, atau penghitungan peringkat otomatis.
