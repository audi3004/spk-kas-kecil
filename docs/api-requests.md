# Permohonan dana kas kecil

## Akses dan batas tahap ini

Administrator dapat melihat semua menu, membuat permohonan sendiri, dan membaca monitoring seluruh pemohon. Pemohon membuat dan membaca miliknya sendiri; Keuangan membaca monitoring/detail seluruh pemohon. Hak edit, hapus, dan ajukan selalu dibatasi pemilik record, termasuk untuk Administrator. Menu Permohonan menggunakan route `/pengajuan-saya` yang sudah ada. Menu Monitoring memakai `/monitoring-pengajuan`.

Alur: DRAFT -> SUBMITTED -> UNDER_REVIEW -> VERIFIED -> APPROVED. Pemeriksa dapat mengembalikan UNDER_REVIEW/VERIFIED menjadi RETURNED atau menolak menjadi REJECTED. Pemilik dapat memperbaiki RETURNED lalu mengajukan ulang menjadi SUBMITTED. Administrator dan Keuangan berwenang memeriksa, mengubah fakta dampak/pengganti, dan mengambil keputusan sesuai arahan pemilik proyek terbaru. Permohonan yang disetujui/ditolak bersifat final dan terkunci; tidak ada pencairan otomatis. Semua isian wajib lengkap saat menyimpan draf. Lampiran, pemetaan rating, dan pemeringkatan pengajuan belum diterapkan.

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
  "impact": "Penyerahan sertifikat tertunda apabila pencetakan belum selesai.",
  "substitute": "Belum tersedia sertifikat cetak pengganti untuk peserta."
}
```

PUT menggunakan isian sama ditambah `revision` integer. userId, status, skor dan field lain ditolak dari body. Identitas pemohon ditetapkan oleh sesi backend. Jenis transaksi wajib sesuai bagian. Nama maks 190 karakter, kegiatan 500, dampak/pengganti masing-masing 2000; teks wajib diisi dan trim. Nominal positif dikirim string desimal dengan titik, maks 16 digit bilangan bulat dan 2 digit pecahan (kapasitas DECIMAL(18,2)); tampilan form menerima koma atau titik tanpa pemisah ribuan. Tanggal valid DATE, tahun 1000-9999. Tidak ada kebijakan menolak tanggal lewat sebelum aturan bisnis disepakati.

Nominal dipertahankan sebagai string pada input/API/driver; konfigurasi MariaDB memakai bigNumberStrings=true dan decimalAsNumber=false. Tampilan rupiah memformat integer dengan BigInt tanpa melewati Number. Tanggal kebutuhan DATEONLY, timestamp UTC, tampilan Asia/Jakarta.

404 untuk record tidak ada atau record pengguna lain pada operasi milik sendiri. 403 untuk role/monitoring tidak berizin, 422 untuk isian/relasi tidak valid, 409 untuk revisi usang/status terkunci. Transaksi dan row lock membuat edit/hapus/ajukan serentak aman; operasi kedua memakai revisi usang ditolak. Foreign key RESTRICT menjaga pengguna/bagian/jenis transaksi yang sudah dipakai.

## Database dan verifikasi

Migration `202611160003-requests.cjs` menambah tabel requests dan indeks pemilik/status/tanggal pembuatan. Jalankan `npm run migrate -w backend` dari root sebelum startup. Tidak ada seed permohonan fiktif pada database kerja.

`npm run test:db -w backend` menguji HTTP nyata pada MariaDB: tiga role, kepemilikan, opsi, relasi bagian, nominal besar/desimal kecil, tanggal tidak valid, pagination/sort, konflik revisi/edit serentak, penguncian setelah diajukan, tambah/edit/hapus draf Administrator dan monitoring. Record dan akun fixture dibersihkan sesudah tes. `npm test` mencakup kontrak validasi. Pemeriksaan visual browser belum dilakukan.

## Approval dan riwayat

Migration `202611160004-request-events.cjs` menambahkan request_events. Setiap pengajuan baru mencatat event SUBMIT dengan pemohon, role, waktu UTC, revisi serta snapshot fakta kebutuhan; penulisan event dan perubahan status berada dalam transaksi yang sama. Detail mengembalikan history berurutan menurut revisi. Riwayat tidak mempunyai endpoint edit/hapus. Request dan aktor memakai foreign key RESTRICT. Data lama tidak diberi riwayat buatan.

Halaman Approval & Koreksi menyediakan filter semua status selain DRAFT. GET daftar menerima `view=approval` (hanya Administrator/Keuangan), memaksa lingkup seluruh pemohon dan mengecualikan draf; filter DRAFT di view ini ditolak. Filter default UI adalah SUBMITTED, sehingga permohonan yang mulai diperiksa dapat ditemukan dengan memilih Sedang diperiksa atau mengosongkan filter.

### POST /:id/review

Khusus Administrator/Keuangan. Body strict berisi `action`, `revision` dan `note`; catatan wajib 1-2000 karakter setelah trim untuk semua tindakan kecuali START_REVIEW. Dampak/pengganti opsional 1-2000 karakter dan hanya diterima selain START_REVIEW. Nominal, userId, role, status, tanggal dan atribut lain ditolak pada endpoint pemeriksaan.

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
  "impact": "Kegiatan tertunda apabila bahan belum tersedia.",
  "substitute": "Tidak tersedia pengganti sementara yang layak."
}
```

Perubahan fakta pada VERIFIED melalui UPDATE_REVIEW mengembalikan status UNDER_REVIEW; verifikasi ulang diperlukan sebelum APPROVE. APPROVE yang sekaligus mengubah fakta ditolak 409 REVERIFY_REQUIRED. Tidak ada field rating/bobot pada input pemeriksaan ini. Keputusan manual tidak menghitung prioritas atau mencairkan dana.

Endpoint mengembalikan `{data}` dengan status/revisi terbaru. Detail GET mengembalikan history berisi actorId, actorName, actorRole, waktu UTC, action, status sebelum/sesudah, revision, catatan, snapshot fakta sesudah serta snapshot.before sebelum tindakan. Identitas pemeriksa diambil dari sesi backend. Pemohon melihat catatan melalui detail/riwayat atau langsung di form perbaikan RETURNED. Simpan perbaikan menghasilkan CORRECT, lalu submit ulang menghasilkan RESUBMIT. Histori lama tetap dipertahankan; tidak ada API untuk mengubah/menghapus audit.

Mutasi dan audit satu transaksi dengan row lock serta revisi: jika pencatatan audit gagal, status/fakta ikut rollback. Jika dua pemeriksa memutuskan pada revisi yang sama, hanya satu berhasil dan satu mendapat 409. Status final tidak bisa dibuka ulang pada implementasi ini. Perubahan tabel tidak diperlukan untuk status baru karena kolom status sudah STRING(16); migration request_events tetap digunakan. Tidak ada seed keputusan atau pengajuan uji permanen.
