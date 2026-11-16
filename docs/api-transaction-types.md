# API Master Jenis Transaksi

Base URL `/api/v1`. Semua endpoint di bawah hanya untuk Administrator aktif, menggunakan `Authorization: Bearer <accessToken>`. Sesi tidak valid mendapat 401 dan role lain mendapat 403. Frontend ada di `/master/jenis-transaksi`.

## Struktur data

`importance_levels`: score sebagai primary key (1-5), name, description. Lima definisi sesuai daftar pemilik proyek, ditambahkan melalui seed, tanpa menu/API CRUD. Ini rating jenis transaksi untuk C1, terpisah dari bobot Fuzzy AHP maupun skala perbandingan berpasangan. Belum ada normalisasi rating atau mesin hitung.

`transaction_types`: id UUID, code unik, divisionId, name, example, importanceScore, createdAt dan updatedAt UTC. Foreign key melindungi relasi ke divisions dan importance_levels. Bagian yang masih digunakan ditolak saat dihapus (409 DIVISION_IN_USE).

Body POST/PUT:

```json
{
  "code": "AWARD-01",
  "divisionId": "<UUID bagian Award Ceremony>",
  "name": "Pencetakan sertifikat penghargaan",
  "example": "Cetak sertifikat penerima penghargaan",
  "importanceScore": 5
}
```

| Field           | Aturan                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| code            | Wajib, trim, 1-32 karakter ASCII huruf/angka/garis bawah/tanda hubung, disimpan uppercase, unik global |
| divisionId      | Wajib, UUID bagian yang tersedia                                                                       |
| name            | Wajib, trim, 1-190 karakter                                                                            |
| example         | Opsional, trim, maksimal 500 karakter; kosong/diabaikan disimpan null                                  |
| importanceScore | Wajib, angka bulat JSON 1-5; harus tersedia pada tabel referensi                                       |

Field input yang tidak dikenal ditolak. PUT mengirim keseluruhan isian, termasuk code, divisionId, name dan importanceScore. Tidak ada input bobot kriteria.

## Endpoint

| Method | Path                       | Respons sukses                                                                                            |
| ------ | -------------------------- | --------------------------------------------------------------------------------------------------------- |
| GET    | /transaction-types         | `{data: [...], meta: {page,pageSize,total,totalPages}}`                                                   |
| GET    | /transaction-types/options | `{data: {divisions: [...], importanceLevels: [...]}}`; pilihan bagian lengkap tanpa pemotongan pagination |
| GET    | /transaction-types/:id     | `{data: {...}}`                                                                                           |
| POST   | /transaction-types         | 201 `{data: {...}}`                                                                                       |
| PUT    | /transaction-types/:id     | 200 `{data: {...}}`                                                                                       |
| DELETE | /transaction-types/:id     | 204 tanpa body                                                                                            |
| GET    | /importance-levels         | `{data: [...]}`, urut skor 5 ke 1; baca saja                                                              |

Setiap data jenis transaksi menyertakan `division: {id,code,name}` dan `importanceLevel: {score,name,description}` untuk tampilan.

Query daftar: `search` (kode/nama/contoh, maksimal 190 karakter), `divisionId`, `importanceScore` (1-5), `page` (default 1), `pageSize` (default 20, maksimal 100), `sort` (name/code/importanceScore/createdAt), `direction` (ASC/DESC, default DESC). Sort default name. Parameter di luar whitelist ditolak. Karakter %, \_ dan backslash dalam pencarian diperlakukan literal.

Error `{error:{code,message,details?}}`: 422 untuk validasi/relasi tidak valid, 404 TRANSACTION_TYPE_NOT_FOUND, 409 TRANSACTION_TYPE_CODE_EXISTS. Konflik foreign key ketika penghapusan dipetakan ke 409 TRANSACTION_TYPE_IN_USE apabila fitur terkait ditambahkan nanti. Error SQL/stack tidak diteruskan ke browser.

## Migration dan seeder

```bash
npm run migrate
npm run seed:transaction-types
```

Seeder ini mengisi lima skala dan 24 jenis transaksi sesuai tabel pemilik proyek, serta menjalankan dependensi seed enam bagian jika belum tercatat. Publishing dan Publication dipertahankan terpisah. Nama bagian harus ditemukan tepat satu kali; seed gagal secara atomik bila data bagian hilang/ambigu. Data yang sudah ada berdasarkan kode atau pasangan bagian/nama tidak ditimpa. Kode seed merupakan identitas teknis awal yang dapat diubah melalui CRUD.

Runner memeriksa riwayat Sequelize dan melewati seed yang sudah dieksekusi dengan exit code 0. Seeder menolak production dan tidak menyediakan undo yang menghapus data otomatis. Tidak ada paket baru.

## Verifikasi

Tes HTTP dengan MariaDB nyata mencakup CRUD, detail, kode duplikat, tipe/rentang skala, relasi tidak tersedia, input asing, filter bagian/kepentingan, pagination, pencarian literal, 404/422, referensi read-only, izin Pemohon/Keuangan serta penolakan hapus bagian yang masih dipakai. Fixture dan sesi uji dibersihkan berdasarkan ID yang dibuat tes. Seluruh 24 data seed dicocokkan dengan nama, bagian, contoh dan skala yang diberikan pengguna; rerun seed tidak mengubah data.
