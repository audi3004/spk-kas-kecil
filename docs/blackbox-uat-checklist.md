# Checklist Black Box Testing dan UAT PRIKAS

Versi 1.0 - 9 Desember 2026. Terdapat **60 kasus Black Box** dan **10 skenario UAT**.

Dokumen ini adalah lembar pelaksanaan, bukan laporan hasil lulus. Hasil aktual, status, bukti dan tanda tangan diisi setelah pengujian langsung. Pengujian unit/integrasi pengembang tidak otomatis menjadi hasil UAT pengguna.

## 1. Identitas pelaksanaan

| Informasi                   | Isian                                            |
| --------------------------- | ------------------------------------------------ |
| Aplikasi                    | PRIKAS                                           |
| Versi build/commit          | ...                                              |
| Lingkungan/URL              | http://localhost:5173 (sesuaikan lingkungan uji) |
| Tanggal dan waktu           | ... WIB                                          |
| Nama penguji                | ...                                              |
| Perwakilan Pemohon          | ...                                              |
| Perwakilan Checker/Keuangan | ...                                              |
| Perwakilan Approver         | ...                                              |
| Administrator/pengelola     | ...                                              |
| Browser/versi dan perangkat | ...                                              |
| Lebar layar/skala UI        | ...                                              |
| Folder bukti                | ...                                              |

## 2. Persiapan

- [ ] Gunakan lingkungan dan data simulasi; cadangkan konfigurasi sebelum mengubah master, role atau bobot.
- [ ] Siapkan Pemohon A dan B, Checker X, Approver Y dan Administrator. ID Checker dan Approver untuk keputusan yang sama harus berbeda.
- [ ] Pastikan role Keuangan bertahap CHECKER dan Administrator bertahap APPROVER sesuai konfigurasi saat ini.
- [ ] Siapkan enam divisi, jenis transaksi, kondisi C3/C5 aktif, rentang C2/C4 lengkap dan model aktif TFN v2 yang konsisten.
- [ ] Catat model/versi/bobot aktif, aturan rating, hak akses dan jumlah data sebelum pengujian.
- [ ] Gunakan awalan UAT pada data baru dan catat ID-nya.
- [ ] Siapkan alat HTTP atau browser Network untuk pengujian akses langsung, token, manipulasi body dan input yang tidak tersedia melalui UI.
- [ ] Simpan screenshot per ID kasus; bukti API memuat URL/method, input tanpa rahasia dan status respons. Jangan melampirkan token, cookie atau password.

Black Box memeriksa respons sistem terhadap input/tindakan; UAT memeriksa kesesuaian alur dengan pekerjaan pengguna. Checklist mengikuti perubahan terbaru: monitoring berada dalam Permohonan, Checker terpisah dari Approver, rating C1-C5 satu menu, skala UI 10/12/14/16/18 px dan TFN v2.

Akun Pemohon bernama sesuai divisi belum berarti pembatasan akses berdasarkan divisi. Cakupan Pemohon saat ini berdasarkan kepemilikan permohonan. Fitur pencairan, bukti pembayaran, upload lampiran, notifikasi eksternal dan ekspor yang belum dibuat berada di luar cakupan penerimaan ini.

## 3. Data pembanding

| Fixture      | Penyiapan dan hasil pembanding                                                                                                                                                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Akun         | Pemohon A/B dan Checker X berbeda dari Approver Y. Gunakan daftar akun uji, tanpa menuliskan password dalam laporan.                                                                                                                                                |
| Status       | Siapkan permohonan terpisah pada status DRAFT, SUBMITTED, UNDER_REVIEW, RETURNED, VERIFIED, APPROVED, REJECTED. VERIFIED harus melalui proses Checker sah.                                                                                                          |
| Rentang      | Khusus pengujian: C2 NEED_DATE [0,8) rating 5 dan [8,tanpa batas) rating 1; C4 [0,100000) rating 5 dan [100000,tanpa batas) rating 1. Pulihkan sesudah uji.                                                                                                         |
| Tanggal      | T adalah tanggal acuan batch yang dicatat penguji. Uji kebutuhan T+7, T+8 dan T-1 dalam kalender Asia/Jakarta.                                                                                                                                                      |
| Bobot sama   | Lima kriteria, seluruh pasangan sama penting: masing-masing bobot 0,2 dan CR=0. Ini fixture, bukan kebijakan perusahaan.                                                                                                                                            |
| Dua kriteria | C1 lebih penting dari C2, intensitas 3: TFN (1,3,5), balik (1/5,1/3,1); bobot sekitar 0,70700594419363 dan 0,29299405580637; CR=0.                                                                                                                                  |
| Prioritas    | Gunakan bobot sama. A/B mempunyai rating C1-C5 [5,5,5,1,5]; C [5,1,1,5,1]. Petakan melalui master/rentang dan kondisi terverifikasi. A/B bernominal >=100000 dan kebutuhan T+7; C bernominal <100000 dan kebutuhan T+8. Harapan skor 84%,84%,52% dan ranking 1,1,3. |

Gunakan toleransi 1e-9 untuk bobot/skor angka penuh; tampilan harus sesuai pembulatan hasil pembanding. Aktifkan model fixture hanya di lingkungan uji dan pulihkan konfigurasi setelah selesai.

## 4. Pengisian hasil

Status: **BT** Belum Diuji, **L** Lulus, **G** Gagal, **TB** Terblokir, **NA** Tidak Berlaku. BT bukan hasil penerimaan; TB/NA wajib disertai alasan. Bukti dapat dinamai `BB-AUTH-01-01.png`. Isi aktual dengan hasil yang terlihat, bukan menyalin harapan tanpa pelaksanaan.

Jika satu baris berisi beberapa variasi, semua variasi harus lolos agar L; dapat dipecah menjadi subkasus a/b/c. Catat retest sebagai pelaksanaan baru agar kegagalan awal dan buktinya tidak terhapus.

## 5. Checklist Black Box

### 5.1. Autentikasi dan sesi

| ID         | Pelaku      | Skenario dan langkah                                                               | Hasil yang diharapkan                                                                                           | Aktual | Status | Bukti/temuan |
| ---------- | ----------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------ | ------ | ------------ |
| BB-AUTH-01 | Semua       | Login dengan username/password akun aktif.                                         | Identitas benar; dashboard/menu berizin terbuka.                                                                | ...    | BT     | ...          |
| BB-AUTH-02 | Semua       | Login dengan password salah, username tidak terdaftar, dan isian kosong.           | Login ditolak/validasi tampil; tidak terbentuk sesi sah.                                                        | ...    | BT     | ...          |
| BB-AUTH-03 | Semua       | Login lalu refresh halaman pada menu terlindungi.                                  | Sesi pulih tanpa halaman kosong atau error menuKeys.                                                            | ...    | BT     | ...          |
| BB-AUTH-04 | Semua       | Logout lalu buka URL terlindungi; coba sesi lama melalui API.                      | Meminta login; sesi yang dicabut ditolak.                                                                       | ...    | BT     | ...          |
| BB-AUTH-05 | Penguji API | Uji akun nonaktif; endpoint terlindungi tanpa token, token diubah dan kedaluwarsa. | Akun nonaktif ditolak; token tidak sah menghasilkan 401 tanpa data terlindungi.                                 | ...    | BT     | ...          |
| BB-AUTH-06 | Penguji API | Preflight/login ber-origin localhost:5173; ulangi dengan 127.0.0.1:5173.           | Localhost diizinkan dengan credentials; origin IP tidak mendapat izin CORS dan login ber-origin IP ditolak 403. | ...    | BT     | ...          |

### 5.2. Hak akses dan navigasi

| ID           | Pelaku      | Skenario dan langkah                                                    | Hasil yang diharapkan                                                             | Aktual | Status | Bukti/temuan |
| ------------ | ----------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------ | ------ | ------------ |
| BB-ACCESS-01 | Pemohon     | Periksa menu lalu buka URL/API pengaturan tanpa izin.                   | Menu mengikuti role; akses langsung tetap ditolak.                                | ...    | BT     | ...          |
| BB-ACCESS-02 | Keuangan    | Buka Permohonan, Approval dan Prioritas sebagai CHECKER.                | Dapat memeriksa/memverifikasi; tidak memiliki keputusan Approver.                 | ...    | BT     | ...          |
| BB-ACCESS-03 | Admin       | Periksa seluruh menu dan tindakan Approval.                             | Semua menu tersedia; tahap APPROVER memberi keputusan setelah verifikasi Checker. | ...    | BT     | ...          |
| BB-ACCESS-04 | Semua       | Collapse/expand Master Data dan Administrator; uji drawer ponsel.       | Kelompok/menu aktif jelas dan navigasi dapat dipakai.                             | ...    | BT     | ...          |
| BB-ACCESS-05 | Admin       | Buka menu rating dan kelima tab; coba URL lama jenis transaksi/kondisi. | Satu menu C1-C5; URL lama menuju tab C1/C3; tidak ada menu master duplikat.       | ...    | BT     | ...          |
| BB-ACCESS-06 | Pemohon A/B | Buat pengajuan A; sebagai B cari dan akses ID-nya melalui URL/API.      | B tidak dapat membaca/mengubah data A; tidak ada kebocoran detail.                | ...    | BT     | ...          |

### 5.3. Master divisi dan rating

| ID           | Pelaku    | Skenario dan langkah                                                                                                     | Hasil yang diharapkan                                                                                | Aktual | Status | Bukti/temuan |
| ------------ | --------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ------ | ------ | ------------ |
| BB-MASTER-01 | Admin     | Tambah/ubah divisi UAT; uji nama/kode kosong, kode duplikat; hapus divisi tanpa referensi dan yang masih dipakai.        | CRUD valid berhasil; validasi dan referensi mencegah data tidak sah/penghapusan yang merusak relasi. | ...    | BT     | ...          |
| BB-MASTER-02 | Admin     | Di C1 tambah/ubah/hapus jenis transaksi uji; cari dan filter bagian/kepentingan.                                         | CRUD dan filter sesuai; hanya bagian sah dan rating integer 1-5 diterima; kode duplikat ditolak.     | ...    | BT     | ...          |
| BB-MASTER-03 | Admin     | Di C2 simpan dasar waktu dan rentang dari 0 hingga tanpa batas; coba celah, irisan, hari desimal atau tanpa dasar waktu. | Konfigurasi valid tersimpan; konfigurasi tidak sah ditolak tanpa menimpa yang lama.                  | ...    | BT     | ...          |
| BB-MASTER-04 | Admin     | Di C3/C5 tambah/ubah/nonaktifkan kondisi; coba nama duplikat, kosong dan rating 0/6/desimal melalui API.                 | Kondisi aktif tersedia untuk pilihan baru; data tidak sah ditolak; tidak ada master kondisi ganda.   | ...    | BT     | ...          |
| BB-MASTER-05 | Admin     | Di C4 simpan rentang nominal lengkap; coba negatif, >2 desimal, celah/irisan dan rentang nonaktif.                       | Rentang valid tersimpan; rentang/format tidak sah ditolak; bawah inklusif dan atas eksklusif.        | ...    | BT     | ...          |
| BB-MASTER-06 | Admin A/B | A dan B buka C3; A simpan lalu B simpan revisi lama.                                                                     | Simpan B ditolak sebagai konflik; perubahan A tidak tertimpa.                                        | ...    | BT     | ...          |

### 5.4. Pengguna dan hak akses

| ID         | Pelaku  | Skenario dan langkah                                                                                 | Hasil yang diharapkan                                                                                                                    | Aktual | Status | Bukti/temuan |
| ---------- | ------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------ | ------------ |
| BB-USER-01 | Admin   | Buat role UAT dengan dashboard/requests, cakupan OWN; coba menu palsu/kosong dan kode duplikat.      | Role valid tersimpan terpisah dari pengguna; role tidak sah ditolak.                                                                     | ...    | BT     | ...          |
| BB-USER-02 | Admin   | Tambah akun UAT dengan username unik, password valid, role aktif; login sebagai akun baru.           | Akun dapat login; menu/cakupan sesuai role; password tidak tampil pada daftar/API.                                                       | ...    | BT     | ...          |
| BB-USER-03 | Admin   | Coba username duplikat, password tidak memenuhi validasi dan role nonaktif.                          | Pembuatan ditolak dengan validasi; akun lama tidak berubah.                                                                              | ...    | BT     | ...          |
| BB-USER-04 | Admin   | Reset password akun uji, uji password lama/baru; nonaktifkan akun; cabut izin ratings dari role uji. | Password lama ditolak, yang baru berlaku; akun nonaktif dan izin yang dicabut tidak bisa dipakai; sesi terkait dicabut sesuai perubahan. | ...    | BT     | ...          |
| BB-USER-05 | Admin   | Coba menghapus/mengubah role Administrator bawaan, menonaktifkan diri atau mengganti role sendiri.   | Tindakan yang dilindungi ditolak; akses administrator tetap terjaga.                                                                     | ...    | BT     | ...          |
| BB-USER-06 | Pemohon | Login dengan masing-masing akun enam divisi; buat dan lihat permohonan sendiri.                      | Semua akun dapat menjalankan tugas Pemohon; tidak otomatis mendapat akses data akun divisi lain.                                         | ...    | BT     | ...          |

### 5.5. Permohonan

| ID        | Pelaku  | Skenario dan langkah                                                                                                             | Hasil yang diharapkan                                                                          | Aktual | Status | Bukti/temuan |
| --------- | ------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------ | ------ | ------------ |
| BB-REQ-01 | Pemohon | Isi nama, bagian/jenis, kegiatan, nominal positif, tanggal, dampak dan pengganti aktif; simpan draft.                            | Draft tersimpan dan detail sesuai input.                                                       | ...    | BT     | ...          |
| BB-REQ-02 | Pemohon | Kosongkan isian wajib; coba nominal 0/negatif, format >2 desimal dan tanggal tidak valid.                                        | Validasi mencegah penyimpanan; tidak ada data sebagian.                                        | ...    | BT     | ...          |
| BB-REQ-03 | Pemohon | Ganti bagian A ke B; kirim jenis A untuk bagian B melalui API; nonaktifkan kondisi setelah form dibuka lalu simpan pilihan lama. | Pilihan jenis mengikuti bagian; pasangan salah/kondisi tidak aktif ditolak backend.            | ...    | BT     | ...          |
| BB-REQ-04 | Pemohon | Edit draft sendiri; hapus draft uji dengan konfirmasi; ajukan draft lengkap lain.                                                | Edit/hapus valid berhasil; pengajuan menjadi SUBMITTED dengan riwayat, bukan draft bebas edit. | ...    | BT     | ...          |
| BB-REQ-05 | Pemohon | Pada RETURNED baca catatan, perbaiki lalu ajukan ulang.                                                                          | Perbaikan tersimpan, kembali SUBMITTED; catatan dan riwayat lama tetap tersedia.               | ...    | BT     | ...          |
| BB-REQ-06 | Pemohon | Cari, filter status, pindah halaman dan buka detail/riwayat di Permohonan.                                                       | Hasil sesuai data milik sendiri; status/catatan dapat dipantau tanpa menu Monitoring terpisah. | ...    | BT     | ...          |

### 5.6. Approval berjenjang

| ID        | Pelaku          | Skenario dan langkah                                                                                                      | Hasil yang diharapkan                                                                | Aktual | Status | Bukti/temuan |
| --------- | --------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------ | ------ | ------------ |
| BB-APP-01 | Checker         | Mulai pemeriksaan SUBMITTED; koreksi C3/C5 dengan catatan; verifikasi.                                                    | Status UNDER_REVIEW lalu VERIFIED; fakta/rating dan audit sebelum/sesudah tersimpan. | ...    | BT     | ...          |
| BB-APP-02 | Checker/Pemohon | Kembalikan UNDER_REVIEW dengan catatan, lalu buka sebagai Pemohon.                                                        | Status RETURNED; alasan perbaikan terbaca dan dapat ditindaklanjuti.                 | ...    | BT     | ...          |
| BB-APP-03 | Approver        | Setujui satu VERIFIED hasil Checker lain; tolak VERIFIED lain dengan alasan.                                              | APPROVED/REJECTED sesuai tindakan; catatan dan pelaku tercatat; C3/C5 tidak berubah. | ...    | BT     | ...          |
| BB-APP-04 | Penguji API     | Checker mencoba APPROVE; Approver mencoba UPDATE_REVIEW/VERIFY atau menyisipkan C3/C5 saat APPROVE.                       | Tindakan/field di luar kewenangan ditolak; status/fakta tidak berubah.               | ...    | BT     | ...          |
| BB-APP-05 | Approver        | Coba approve sebelum VERIFIED, tanpa catatan wajib, dengan pemeriksa ber-ID sama melalui role uji, dan ubah status final. | Urutan tidak sah, catatan kosong, pelaku sama dan perubahan final ditolak.           | ...    | BT     | ...          |
| BB-APP-06 | Approver A/B    | Buka VERIFIED sama dalam dua sesi; A mengambil keputusan lalu B memakai revisi lama.                                      | Hanya satu keputusan berlaku; yang kedua konflik; audit tidak ganda.                 | ...    | BT     | ...          |

### 5.7. Kriteria dan bobot Fuzzy AHP

| ID         | Pelaku          | Skenario dan langkah                                                                                             | Hasil yang diharapkan                                                                                             | Aktual | Status | Bukti/temuan |
| ---------- | --------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------ | ------ | ------------ |
| BB-FAHP-01 | Pengelola Bobot | Buat model 5/3 kriteria; coba hanya 1; isi sebagian jawaban, simpan lalu hitung.                                 | 5 kriteria = 10 pasangan, 3 = 3; satu kriteria ditolak; parsial boleh disimpan tetapi belum dapat dihitung.       | ...    | BT     | ...          |
| BB-FAHP-02 | Pengelola Bobot | Uji sama penting 1, intensitas 8/9; coba 0/10, pasangan ganda dan bobot manual melalui API.                      | Input tidak sah ditolak; v2 memakai TFN 8=(6,8,10), 9=(7,9,11), reciprocal (1/u,1/m,1/l), tanpa clipping ke 9.    | ...    | BT     | ...          |
| BB-FAHP-03 | Pengelola Bobot | Hitung fixture bobot sama; hitung fixture dua kriteria secara terpisah.                                          | Bobot sama = 20% tiap kriteria; dua kriteria sekitar 70,700594%/29,299406%; CR=0 dan total mendekati 100%.        | ...    | BT     | ...          |
| BB-FAHP-04 | Pengelola Bobot | Buat siklus C1 > C2 (9), C2 > C3 (9), C3 > C1 (9); hitung dan coba aktifkan.                                     | CR > 0,10 dapat ditinjau; aktivasi ditolak karena tidak konsisten.                                                | ...    | BT     | ...          |
| BB-FAHP-05 | Pengelola Bobot | Aktifkan model konsisten, lalu versi lain; coba edit model historis dan buat clone.                              | Maksimal satu ACTIVE; versi sebelumnya INACTIVE dan hasil tetap; edit historis ditolak, clone menjadi draft baru. | ...    | BT     | ...          |
| BB-FAHP-06 | Pengelola Bobot | Hapus draft belum pernah aktif tanpa turunan; batalkan konfirmasi lain; coba hapus model published/berreferensi. | Hapus hanya draft yang sah; batal tidak menghapus; riwayat dan referensi dilindungi.                              | ...    | BT     | ...          |

### 5.8. Prioritas pengajuan

| ID         | Pelaku   | Skenario dan langkah                                                                                   | Hasil yang diharapkan                                                                             | Aktual | Status | Bukti/temuan |
| ---------- | -------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------ | ------ | ------------ |
| BB-PRIO-01 | Keuangan | Siapkan DRAFT, SUBMITTED, VERIFIED sah dan APPROVED; hitung prioritas.                                 | Hanya VERIFIED dengan bukti Checker/revisi valid diperingkat; bukan sekadar label VERIFIED.       | ...    | BT     | ...          |
| BB-PRIO-02 | Keuangan | Uji tanpa model aktif; uji aturan yang dibutuhkan tidak lengkap; coba hitung.                          | Diberi alasan konfigurasi; tidak memakai bobot/rating palsu sebagai fallback.                     | ...    | BT     | ...          |
| BB-PRIO-03 | Keuangan | Filter bagian, jenis, tanggal kebutuhan dan pencarian; tentukan tanggal acuan dan hitung.              | Kandidat sesuai kombinasi filter; filter/tanggal tersimpan dalam batch.                           | ...    | BT     | ...          |
| BB-PRIO-04 | Keuangan | Dengan fixture rentang, uji hari 7/8 dan nominal 99999,99/100000; uji T-1 dengan EXCLUDE/CLAMP_ZERO.   | Batas masuk tepat satu rentang; EXCLUDE memberi alasan, CLAMP_ZERO memakai 0 hari pada NEED_DATE. | ...    | BT     | ...          |
| BB-PRIO-05 | Keuangan | Hitung fixture A/B/C berbobot sama; lihat kontribusi dan ranking.                                      | A/B=84%, C=52%; ranking 1,1,3; total skor sesuai jumlah kontribusi bobot x rating/5.              | ...    | BT     | ...          |
| BB-PRIO-06 | Keuangan | Simpan batch; ubah master/bobot/status lalu buka batch lama; bandingkan status sebelum/sesudah hitung. | Snapshot lama tetap; hitung tidak otomatis menyetujui/menolak/mencairkan dana.                    | ...    | BT     | ...          |

### 5.9. Dashboard

| ID         | Pelaku           | Skenario dan langkah                                                             | Hasil yang diharapkan                                                                                | Aktual | Status | Bukti/temuan |
| ---------- | ---------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------ | ------ | ------------ |
| BB-DASH-01 | Pemohon          | Bandingkan kartu ringkasan dengan permohonan milik sendiri pada beberapa status. | Jumlah/nominal sesuai data sendiri; milik akun lain tidak masuk.                                     | ...    | BT     | ...          |
| BB-DASH-02 | Checker/Approver | Siapkan SUBMITTED/UNDER_REVIEW dan VERIFIED; periksa antrean tiap tahap.         | Checker mendapat tugas pemeriksaan; Approver mendapat tugas keputusan sesuai kewenangan.             | ...    | BT     | ...          |
| BB-DASH-03 | Pengguna berizin | Uji filter dashboard yang tersedia dan cocokkan dengan daftar.                   | Ringkasan berubah sesuai filter dan cakupan role.                                                    | ...    | BT     | ...          |
| BB-DASH-04 | Semua            | Klik tautan tindak lanjut/menu dari dashboard; coba akun tanpa izin konfigurasi. | Tautan menuju halaman relevan yang diizinkan; konfigurasi terlindungi tidak bocor.                   | ...    | BT     | ...          |
| BB-DASH-05 | Semua            | Buka dashboard akun tanpa permohonan.                                            | Kondisi kosong informatif; tidak ada data demo/angka palsu atau error.                               | ...    | BT     | ...          |
| BB-DASH-06 | Penguji          | Cocokkan total rupiah dan waktu/tanggal dengan fixture dalam Asia/Jakarta.       | Tidak ada salah jumlah/pembulatan; tanggal kebutuhan tidak bergeser; waktu audit sesuai zona bisnis. | ...    | BT     | ...          |

### 5.10. Tampilan dan kenyamanan

| ID       | Pelaku           | Skenario dan langkah                                                            | Hasil yang diharapkan                                                                                          | Aktual | Status | Bukti/temuan |
| -------- | ---------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------ | ------ | ------------ |
| BB-UI-01 | Semua            | Pilih Sangat kecil, Kecil, Normal, Besar dan Sangat besar.                      | Ukuran dasar 10/12/14/16/18 px; Normal 14 px; komponen dan overlay mengikuti skala.                            | ...    | BT     | ...          |
| BB-UI-02 | Semua            | Ganti biru/hijau dan terang/gelap/mengikuti sistem; buka dropdown dan dialog.   | Tema konsisten; teks, kontrol dan fokus dapat dibaca pada mode yang diuji.                                     | ...    | BT     | ...          |
| BB-UI-03 | Semua            | Ubah preferensi lalu refresh; pilih Kembali ke pengaturan awal.                 | Preferensi bertahan; reset menjadi biru, mengikuti sistem, Normal 14 px; hak akses/skor tidak berubah.         | ...    | BT     | ...          |
| BB-UI-04 | Pengelola Rating | Buka lima tab C1-C5 pada desktop/ponsel, lalu navigasikan dengan keyboard.      | Badge/judul/keterangan/tab aktif terbaca, fokus jelas; tab dapat digeser pada layar kecil.                     | ...    | BT     | ...          |
| BB-UI-05 | Pengelola Rating | Ubah C3 tanpa simpan; pindah tab lalu pilih batal; ulangi dan pilih abaikan.    | Batal mempertahankan tab/isian; abaikan berpindah tanpa menyimpan perubahan lama.                              | ...    | BT     | ...          |
| BB-UI-06 | Semua            | Uji lebar 360, 768, 1366 px pada Normal; ulangi area penting pada Sangat besar. | Drawer/sidebar, tombol, form dan dialog dapat dipakai; tabel/tab lebar dapat digeser tanpa terpotong permanen. | ...    | BT     | ...          |

## 6. Checklist UAT berdasarkan pekerjaan pengguna

Diisi oleh perwakilan pengguna yang menjalankan alur. Kriteria penerimaan dinilai dari hasil nyata dan komentar pengguna, bukan hanya respons teknis API. Seluruh status awal BT.

| ID     | Pelaku          | Alur pekerjaan                                                               | Kriteria diterima                                                                           | Rujukan Black Box                                                    | Aktual/catatan pengguna | Status | Bukti |
| ------ | --------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------- | ------ | ----- |
| UAT-01 | Pemohon         | Login -> buat draft -> periksa -> ajukan -> pantau.                          | Dapat mengajukan dan menemukan kebutuhannya kembali tanpa bantuan pengembang.               | BB-AUTH-01; BB-REQ-01; BB-REQ-04; BB-REQ-06                          | ...                     | BT     | ...   |
| UAT-02 | Pemohon/Checker | Kembalikan dengan catatan -> perbaiki -> ajukan ulang.                       | Catatan dipahami, data dapat diperbaiki dan riwayat lama tersedia.                          | BB-APP-02; BB-REQ-05                                                 | ...                     | BT     | ...   |
| UAT-03 | Checker         | Periksa kebutuhan -> koreksi dampak/pengganti -> verifikasi.                 | Pilihan kondisi jelas untuk pengelompokan; koreksi hanya pada tahap Checker.                | BB-MASTER-04; BB-APP-01; BB-APP-04                                   | ...                     | BT     | ...   |
| UAT-04 | Approver        | Tinjau VERIFIED dan riwayat Checker lain -> setujui/tolak.                   | Keputusan berbasis fakta terverifikasi; Approver tidak mengedit kriteria faktual.           | BB-APP-03; BB-APP-04; BB-APP-05                                      | ...                     | BT     | ...   |
| UAT-05 | Keuangan        | Pilih filter/tanggal -> hitung -> baca peringkat/kontribusi -> buka riwayat. | Membantu menentukan urutan pembahasan dan menjelaskan hasil tanpa pencairan otomatis.       | BB-PRIO-03; BB-PRIO-05; BB-PRIO-06                                   | ...                     | BT     | ...   |
| UAT-06 | Pengelola Bobot | Isi pasangan -> hitung -> tinjau CR/bobot -> aktifkan model valid.           | Kuesioner dipahami; alasan penolakan ketidakkonsistenan jelas; versi dapat ditelusuri.      | BB-FAHP-01; BB-FAHP-03; BB-FAHP-04; BB-FAHP-05                       | ...                     | BT     | ...   |
| UAT-07 | Admin           | Kelola jenis transaksi C1 dan aturan C2-C5 melalui tab.                      | Lima kriteria mudah ditemukan; tidak ada pengaturan dampak/pengganti berulang di menu lain. | BB-ACCESS-05; BB-MASTER-02; BB-MASTER-03; BB-MASTER-04; BB-MASTER-05 | ...                     | BT     | ...   |
| UAT-08 | Admin           | Buat role/akun -> login uji -> ubah/cabut izin -> uji ulang akses.           | Kewenangan terpisah dari identitas akun; izin yang dicabut benar-benar tertutup.            | BB-USER-01; BB-USER-02; BB-USER-04                                   | ...                     | BT     | ...   |
| UAT-09 | Semua           | Baca dashboard -> cocokkan data -> tindak lanjuti antrean.                   | Ringkasan sesuai kebutuhan tiap role dan data yang berhak diakses.                          | BB-DASH-01; BB-DASH-02; BB-DASH-03; BB-DASH-04                       | ...                     | BT     | ...   |
| UAT-10 | Semua           | Pilih ukuran/tema -> buka tabel/form/dialog -> refresh -> coba ponsel.       | Pengguna menemukan tampilan nyaman dan dapat menyelesaikan alur utama pada perangkat uji.   | BB-UI-01; BB-UI-02; BB-UI-03; BB-UI-04; BB-UI-06                     | ...                     | BT     | ...   |

## 7. Temuan dan pengujian ulang

| ID temuan | ID kasus | Aktual dibanding harapan | Tingkat | Langkah/data reproduksi | Penanggung jawab | Status perbaikan | Hasil/tanggal retest | Bukti |
| --------- | -------- | ------------------------ | ------- | ----------------------- | ---------------- | ---------------- | -------------------- | ----- |
| BUG-001   | ...      | ...                      | ...     | ...                     | ...              | ...              | ...                  | ...   |

- **Kritis:** kebocoran data, pelanggaran hak akses/tahap, hasil bobot/skor/keputusan salah, kehilangan data, atau alur utama tidak dapat diselesaikan.
- **Mayor:** fungsi penting gagal tetapi ada jalan sementara yang dapat dinilai pengguna, tanpa melanggar keamanan atau ketepatan keputusan.
- **Minor:** tampilan/teks atau kenyamanan yang tidak menghambat penyelesaian dan tidak mengubah hasil.

Klasifikasi disepakati penguji dan pemilik proses. Perbaikan ditutup setelah retest kasus terkait dan pemeriksaan dampaknya pada alur utama.

## 8. Rekap hasil

Black Box dan UAT direkap terpisah. Jika baris dipecah menjadi subkasus, catat jumlah final sebelum menghitung persentase.

| Pengujian | Total direncanakan | L   | G   | TB  | NA  | BT  | Persentase lulus |
| --------- | ------------------ | --- | --- | --- | --- | --- | ---------------- |
| Black Box | 60                 | ... | ... | ... | ... | ... | ...              |
| UAT       | 10                 | ... | ... | ... | ... | ... | ...              |

Untuk setiap jenis: `Total = L + G + TB + NA + BT`. `Persentase lulus = L / (Total - NA) x 100%`, hanya jika penyebut lebih dari nol. BT/TB tetap berada dalam penyebut agar kasus belum dijalankan tidak meningkatkan persentase semu. NA hanya dikeluarkan setelah diberi alasan dan disetujui. Jika penyebut nol, tulis Tidak Dapat Dihitung.

## 9. Kriteria keputusan penerimaan

Berikut usulan untuk disepakati sebelum pelaksanaan, bukan hasil atau ketentuan perusahaan yang sudah ditetapkan:

- [ ] Semua alur utama Pemohon -> Checker -> Approver -> Prioritas selesai dengan data dan kewenangan yang benar.
- [ ] Pengujian keamanan, kepemilikan, pemisahan pelaku, ketepatan TFN/bobot/skor dan status keputusan seluruhnya lulus; tidak ada temuan kritis terbuka.
- [ ] Seluruh skenario UAT yang berlaku telah dilaksanakan dan diterima; tidak ada BT/TB yang belum diputuskan untuk cakupan penerimaan.
- [ ] Target Black Box disepakati ...% (usulan minimal 95%); kelonggaran hanya untuk temuan minor yang disetujui, bukan fungsi kritis.
- [ ] Temuan mayor ditutup dan diretest, atau cakupannya dikeluarkan secara tertulis sebelum keputusan penerimaan.
- [ ] Temuan minor tersisa memiliki penanggung jawab, target penyelesaian dan persetujuan pemilik proses.
- [ ] Model/aturan/hak akses khusus pengujian dipulihkan; penanganan data/akun uji disepakati. Jangan menghapus seluruh master untuk membersihkan hasil uji.

## 10. Berita acara dan persetujuan UAT

Pada tanggal ... dilakukan UAT PRIKAS versi/build ... pada lingkungan ... oleh .... Dari ... skenario yang berlaku, ... lulus, ... gagal, ... terblokir dan ... belum diuji. Temuan yang masih terbuka: .... Berdasarkan kriteria yang disepakati, keputusan penerimaan:

- [ ] Diterima.
- [ ] Diterima bersyarat dengan daftar temuan minor dan batas waktu terlampir.
- [ ] Belum diterima; perlu perbaikan dan UAT ulang.

| Pihak                       | Nama/jabatan | Keputusan/catatan | Tanggal | Tanda tangan |
| --------------------------- | ------------ | ----------------- | ------- | ------------ |
| Perwakilan Pemohon          | ...          | ...               | ...     | ...          |
| Perwakilan Checker/Keuangan | ...          | ...               | ...     | ...          |
| Perwakilan Approver         | ...          | ...               | ...     | ...          |
| Administrator/pengelola     | ...          | ...               | ...     | ...          |
| Penguji/pengembang          | ...          | ...               | ...     | ...          |

Lampiran: identitas build, hasil per kasus, bukti pengujian, daftar temuan/retest, pemulihan konfigurasi dan persetujuan pengecualian bila ada. Tanda tangan diberikan berdasarkan hasil pelaksanaan yang diisi, bukan tabel dengan status awal BT.

## 11. Acuan implementasi

- [Brief proyek](../PROJECT_BRIEF.md) sebagai acuan awal, bersama perubahan yang disepakati.
- [README](../README.md).
- [Permohonan dan snapshot](api-requests.md).
- [Hak akses dan dua tahap approval](api-roles.md).
- [Kriteria dan bobot](api-weight-models.md).
- [Fuzzy AHP dan TFN](fuzzy-ahp-method.md).
- [Prioritas dan pembanding skor](api-priorities.md).
- [Dashboard](api-dashboard.md).
