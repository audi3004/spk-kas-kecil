# API Master Divisi/Bagian

Base URL: `/api/v1/divisions`. Semua endpoint memerlukan `Authorization: Bearer <accessToken>` dan role `ADMINISTRATOR` yang aktif. Pemohon dan Keuangan mendapat 403. Token/sesi tidak valid mendapat 401. Nama menu: **Master Divisi/Bagian**, route UI `/master/divisi-bagian`; `/master/unit` dialihkan untuk menjaga tautan lama.

## Data

| Field                 | Aturan                                                                                |
| --------------------- | ------------------------------------------------------------------------------------- |
| id                    | UUID dibuat server                                                                    |
| code                  | Wajib, unik, 1-32 karakter; huruf ASCII, angka, `_`, `-`; trim dan disimpan uppercase |
| name                  | Wajib, trim, 1-120 karakter                                                           |
| description           | Opsional, trim, maksimal 500 karakter; string kosong disimpan null                    |
| createdAt / updatedAt | Timestamp UTC dibuat server                                                           |

Tidak ada status, hierarki, atau relasi pengguna pada tahap ini. Kode dilindungi unique index MariaDB, termasuk ketika request bersamaan. Nama tidak harus unik. Field input selain code/name/description ditolak. Untuk mengosongkan keterangan, kirim string kosong atau jangan isi field tersebut.

## Endpoint

| Method | URL  | Hasil                                                                          |
| ------ | ---- | ------------------------------------------------------------------------------ |
| GET    | /    | Daftar terpaginasikan: `{data: [...], meta: {page,pageSize,total,totalPages}}` |
| GET    | /:id | Detail `{data: {...}}`, atau 404                                               |
| POST   | /    | Membuat data, 201 `{data: {...}}`                                              |
| PUT    | /:id | Mengganti isian code, name dan description, 200 `{data: {...}}`                |
| DELETE | /:id | Menghapus permanen, 204 tanpa body, atau 404                                   |

Contoh body POST/PUT:

```json
{ "code": "FIN", "name": "Keuangan", "description": "Bagian keuangan" }
```

Query GET daftar: `page` (default 1), `pageSize` (default 20, maksimal 100), `search` (pencarian kode/nama, maksimal 120 karakter), `sort` (name/code/createdAt, default name), `direction` (ASC/DESC, default DESC). Contoh: `?page=1&pageSize=10&search=keuangan&sort=name&direction=ASC`. Pencarian memperlakukan `%`, `_`, dan backslash secara literal; query yang tidak terdaftar ditolak. Halaman melewati akhir daftar menghasilkan data kosong dengan metadata total yang tetap benar.

Error mengikuti `{error:{code,message,details?}}`: 422 untuk input/query/UUID tidak valid, 404 DIVISION_NOT_FOUND, 409 DIVISION_CODE_EXISTS untuk kode duplikat. DIVISION_IN_USE (409) disediakan untuk penolakan foreign key jika relasi diperkenalkan nanti. Detail validasi berisi path dan message. Stack dan SQL tidak dikirim ke browser.

## Verifikasi

Migration dijalankan pada MariaDB `prikas_db`. Tes integrasi memakai HTTP Express, JWT/session nyata dan repository MariaDB: CRUD, normalisasi kode, konflik kode, kolom tidak dikenal, panjang input, pencarian literal, pagination/sort, 404/422 serta izin semua endpoint untuk Pemohon/Keuangan. Fixture dan sesi milik tes dibersihkan tanpa mengubah data pengguna.

Jalankan `npm run migrate` lalu `npm run test:db -w backend` setelah bootstrap role dan master yang diperlukan tersedia; tes membuat/membersihkan akun sementara sendiri. Tidak ada paket baru, sync alter/force, atau perubahan skema tambahan. Seeder contoh master tersedia secara eksplisit melalui `npm run seed:divisions`.
