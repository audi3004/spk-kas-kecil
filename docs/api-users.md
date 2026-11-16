# API Pengguna & Hak Akses

Menu Administrator `/master/pengguna`. Identitas akun memakai username; email bukan field pengelolaan atau login pada modul ini. Role tetap PEMOHON, KEUANGAN, ADMINISTRATOR sesuai brief. Metadata role menampilkan ringkasan menu; otorisasi sebenarnya tetap diperiksa API dan guard frontend terpusat.

## Endpoint

Semua endpoint memerlukan `Authorization: Bearer <accessToken>` dan Administrator aktif.

| Method | Path                             | Fungsi                                          |
| ------ | -------------------------------- | ----------------------------------------------- |
| GET    | /api/v1/users/options            | Role, nama, uraian dan daftar menu sesuai role  |
| GET    | /api/v1/users                    | Daftar terpaginasikan `{data,meta}`             |
| GET    | /api/v1/users/:id                | Detail publik pengguna                          |
| POST   | /api/v1/users                    | Membuat akun, 201 `{data}`                      |
| PUT    | /api/v1/users/:id                | Mengubah profil, role/status, 200 `{data,meta}` |
| POST   | /api/v1/users/:id/reset-password | Reset password, 200 `{data,meta}`               |

Body POST: `{username,name,roleCode,password,active?}`. Username unik 3-50 karakter, huruf ASCII/angka/titik/garis bawah/tanda hubung; trim, login case-insensitive. Nama 1-120 karakter. RoleCode harus satu dari tiga role di atas. Active boolean, default true. Password minimal 12 karakter dan maksimal 72 byte UTF-8, disimpan bcrypt cost 12. Konfirmasi password ada di UI dan tidak dikirim ke API.

PUT: `{username,name,roleCode,active,revision}`. Seluruh field wajib; password diubah lewat endpoint reset terpisah. Reset: `{password,revision}`. Field tambahan seperti userId, id, passwordHash, permissions atau role ditolak. Revisi usang mendapat 409 USER_CHANGED. ID invalid 422; tidak ditemukan 404 USER_NOT_FOUND; username duplikat 409 USERNAME_EXISTS.

Data publik hanya id, username, name, roleCode, active, revision, createdAt dan updatedAt. Password plaintext/hash, token dan field privat tidak diserialisasikan ke daftar/detail/respons simpan atau reset. Meta pada perubahan berisi `sessionsRevoked` agar frontend menangani sesi akun sendiri.

Query daftar: page (default 1), pageSize (20, maksimal 100), sort (username/name/createdAt), direction (ASC/DESC), search (username/nama, maksimal 120), roleCode, active (`true`/`false` sebagai string query). Karakter %, \_ dan backslash dicari literal. Parameter di luar whitelist ditolak. UI default memfilter akun aktif; seluruh status tetap dapat dipilih.

## Perlindungan akses dan sesi

- Pengubah ditentukan dari sesi server. Setiap mutasi mengunci row role Administrator, kemudian memeriksa ulang akun pengubah di transaksi. Perubahan antar Administrator terserialisasi sehingga hak yang dicabut saat request berlangsung tidak tetap digunakan.
- Administrator tidak dapat menonaktifkan atau mengganti role akun sendiri (409 SELF_ACCESS_PROTECTED). Dengan pengubah selalu aktif sebagai Administrator, aplikasi mempertahankan akses administrasi.
- Perubahan role, status, atau username selain perubahan kapitalisasi mencabut seluruh sesi pengguna. Reset password selalu mencabut sesi. Mengaktifkan kembali akun tidak menghidupkan sesi lama. Perubahan nama saja mempertahankan sesi dan profil dibaca dari data terbaru.
- Reset/ubah username akun sendiri mengarahkan ke login ulang; perubahan nama sendiri memperbarui konteks profil.
- Login memeriksa kembali active/passwordHash/revision dengan row lock sebelum membuat sesi. Request login yang memakai snapshot lama sebelum reset/perubahan akun tidak dapat menerbitkan sesi baru setelah perubahan tersebut.
- Refresh membaca pengguna melalui transaksi yang sama dengan rotasi sesi; tidak memerlukan koneksi tambahan saat lock sesi dipegang.
- Penonaktifan menjaga akun dan referensi historis. API penghapusan akun tidak disediakan.

Migration `202611160002-user-revision.cjs` menambah revision default 0 tanpa mengubah username/password/role/status existing. Terapkan dengan `npm run migrate`. Tidak ada akun baru yang di-seed untuk modul pengelolaan pengguna.

## Verifikasi

Tes HTTP/MariaDB memakai fixture akun sementara dan membersihkan seluruh akun/sesi milik tes. Cakupan: tambah, login akun baru, hash/privasi respons, duplikat username beda kapitalisasi, validasi, filter/sort/pagination, proteksi akun sendiri, izin Pemohon/Keuangan, role/status/username berubah mencabut access dan refresh, nama saja mempertahankan sesi, reset password mengganti kredensial, sesi lama tidak hidup saat reaktivasi, revisi usang, serta penolakan createSession dengan snapshot login lama. Akun Superadmin dan data pengguna existing tidak diubah oleh tes. Pemeriksaan visual browser halaman baru belum dilakukan.
