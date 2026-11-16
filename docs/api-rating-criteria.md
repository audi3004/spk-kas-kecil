# Pengaturan Aturan Rating Kriteria

Menu Administrator: `/pengaturan/rating-kriteria`. Berbeda dari Kriteria & Bobot (kuesioner Fuzzy AHP) dan dari rating C1 di Master Jenis Transaksi.

## Cakupan

| Kode | Kriteria            | Bentuk konfigurasi                      |
| ---- | ------------------- | --------------------------------------- |
| C2   | Waktu / Urgensi     | Dasar waktu eksplisit dan rentang hari  |
| C3   | Dampak Penundaan    | Pilihan kondisi, penjelasan dan rating  |
| C4   | Nominal Pengajuan   | Rentang rupiah, nama kondisi dan rating |
| C5   | Ketiadaan Pengganti | Pilihan kondisi, penjelasan dan rating  |

Migration membuat katalog empat kriteria; aturan migration awal kosong dan dasar waktu null. Seed simulasi yang kemudian disetujui pemilik proyek mengisi 14 kondisi dan memilih NEED_DATE untuk C2. Data contoh ditandai simulasi, bukan kebijakan final. Administrator menetapkan rating 1-5 untuk setiap kondisi. Skala rating bukan bobot Fuzzy AHP. Tidak ada aktivasi model, pemetaan pengajuan, normalisasi, skor akhir atau peringkat.

Dasar waktu C2 dapat dipilih `NEED_DATE` (jarak tanggal acuan ke tanggal kebutuhan, sesuai arah awal brief) atau `WAITING_DAYS` (lama sejak pengajuan sampai tanggal acuan). Pemilihan wajib ketika menyimpan rentang C2. Tanpa seed, tidak ada default yang dipilihkan. Seed simulasi yang telah disetujui memakai NEED_DATE. Penentuan tanggal acuan nyata, pengajuan terlambat/selisih negatif, dan kebijakan penilaian lintas tanggal belum diimplementasikan.

## API

Semua endpoint menggunakan Bearer access token dan role ADMINISTRATOR aktif. Belum login 401; Pemohon/Keuangan 403.

| Method | Endpoint                      | Hasil                                             |
| ------ | ----------------------------- | ------------------------------------------------- |
| GET    | /api/v1/rating-criteria       | Empat kriteria beserta aturan terurut             |
| GET    | /api/v1/rating-criteria/:code | Detail C2/C3/C4/C5                                |
| PUT    | /api/v1/rating-criteria/:code | Menyimpan keseluruhan daftar aturan satu kriteria |

Respons `{data: ...}`. Objek kriteria berisi code, name, kind (DAYS/CATEGORY/MONEY), timeBasis, revision, updatedBy, timestamps UTC dan rules. Body PUT:

```json
{
  "revision": 0,
  "timeBasis": null,
  "rules": []
}
```

Setiap rule: `id` (UUID existing, opsional untuk rule baru), `label` (wajib, 1-120 karakter), `description` (opsional, maksimal 500), `score` (angka bulat 1-5), `lowerBound`/`upperBound` (string angka atau null). ID baru dibuat server; ID yang bukan milik kriteria ditolak. Maksimal 20 kondisi per kriteria. Nama kondisi tidak boleh duplikat tanpa membedakan kapitalisasi. Isian asing seperti weight/active/role ditolak.

Untuk C3/C5 kedua bound wajib null. Untuk C4/C2 urutan array menentukan urutan rentang: batas bawah termasuk, batas atas tidak termasuk (`[lowerBound, upperBound)`). Mulai dari 0, batas atas harus lebih besar dari batas bawah, batas bawah berikutnya harus sama dengan batas atas sebelumnya, dan rentang terakhir harus upperBound null (tanpa batas). Contoh teknis hari 0-7 ditulis lowerBound `"0"`, upperBound `"8"`; ini penjelasan format, bukan aturan bisnis awal.

Nominal memakai string desimal nonnegatif, maksimal 16 digit bilangan bulat dan 2 digit desimal dengan titik, tanpa pemisah ribuan; disimpan sebagai DECIMAL(18,2). Pembandingan memakai BigInt sen untuk menghindari pembulatan float. Hari harus bilangan bulat nonnegatif dan dikembalikan tanpa akhiran desimal. Arah hubungan nominal/rating tidak ditentukan otomatis. Daftar kosong boleh disimpan agar kriteria kembali belum dikonfigurasi.

Transaksi mengunci row kriteria, memeriksa revisi, mengganti aturan atomik, menyimpan identitas pengguna dari token, dan menaikkan revision. Revision adalah proteksi konkurensi, bukan versi model penilaian aktif. Revisi usang mendapat 409 CONFIG_CHANGED: muat ulang dahulu. Ini konfigurasi awal sebelum fitur pengajuan/hasil penilaian; snapshot historis dan model aktif immutable akan diatur pada fitur penilaian nanti.

Validasi 422 beserta path/message; ID rule asing 422 INVALID_RULE_ID. Error server tidak mengirim SQL/stack. Nama/kode/jenis empat kriteria tidak dapat diubah melalui body.

## Verifikasi dan keterbatasan

Migration `202611130003-rating-criteria.cjs` membuat rating_criteria dan rating_rules serta metadata sistem empat kriteria, tanpa seed aturan/rating. Terapkan dengan `npm run migrate`. Pengaturan dapat dipakai tanpa seed, atau isi data awal simulasi yang disetujui dengan `npm run seed:rating-criteria`.

Tes murni mencakup rentang presisi besar, gap/overlap, ujung terbuka, skor dan tipe, hari bulat, pilihan dasar waktu, kondisi duplikat dan penolakan field bobot. Tes HTTP MariaDB mencakup role, simpan/ubah, revisi usang, ID rule asing, presisi dan roundtrip. Seluruh perubahan konfigurasi pada tes integrasi diisolasi dalam transaksi yang selalu rollback; sesi uji dibersihkan. Belum dilakukan pemeriksaan visual browser pada halaman ini.
