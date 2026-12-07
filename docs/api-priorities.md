# Prioritas Pengajuan

## Tujuan dan batas fitur

Menu `priorities` memberi kewenangan menghitung rekomendasi lintas pemohon yang berstatus VERIFIED serta membaca riwayat perhitungan. Menu ini tidak memberi hak mengoreksi data, menyetujui, mengubah model, atau mencairkan dana. Checker/Approver tetap mengikuti modul Approval. Alternatif adalah setiap permohonan, bukan jenis transaksi/bagian.

Halaman menyediakan filter bagian, jenis transaksi, tanggal kebutuhan mulai/sampai, pencarian nama kebutuhan, tanggal acuan bersama dan kebijakan tanggal lewat. Model aktif tidak diaktifkan otomatis. Jika tidak ada model aktif, metode tidak didukung, CR tidak konsisten, atau aturan C2/C4 yang dipakai belum tersedia, perhitungan diblokir dan alasan ditampilkan. Riwayat lama tetap dapat dibaca.

## API /api/v1/priorities

Semua endpoint memerlukan sesi aktif dan izin menu priorities di backend.

| Method | Endpoint     | Fungsi                                                                                                   |
| ------ | ------------ | -------------------------------------------------------------------------------------------------------- |
| GET    | /options     | Pilihan bagian/jenis transaksi, tanggal bisnis Jakarta, metadata/bobot model aktif, kesiapan konfigurasi |
| POST   | /batches     | Hitung dan simpan snapshot peringkat baru (201)                                                          |
| GET    | /batches     | Daftar metadata riwayat dengan pagination                                                                |
| GET    | /batches/:id | Baca snapshot lengkap sebuah perhitungan                                                                 |

Tidak tersedia PUT/DELETE hasil. List memakai page/pageSize (maks 100), sort createdAt/referenceDate/name, direction ASC/DESC dan search nama perhitungan. Detail ID berupa UUID. Respons list `{data,meta}`, opsi/detail/create `{data}`. Endpoint tidak menerima bobot, rating, skor, modelId atau kandidat buatan client.

Contoh POST (UUID filter harus berasal dari options):

```json
{
  "name": "Prioritas kebutuhan awal Desember",
  "referenceDate": "2026-11-30",
  "overduePolicy": "EXCLUDE",
  "neededFrom": "2026-11-30",
  "neededTo": "2026-12-15",
  "search": ""
}
```

name wajib 1-120 karakter; referenceDate berupa DATE valid tahun 1000-9999; overduePolicy wajib EXCLUDE/CLAMP_ZERO. Filter opsional divisionId/transactionTypeId UUID, neededFrom/neededTo DATE dengan awal <= akhir, search maks 120 karakter. Filter tanggal menggunakan tanggal kebutuhan; data/status yang dibaca tetap snapshot saat hitung, bukan kondisi historis pada referenceDate.

EXCLUDE memisahkan tanggal kebutuhan yang lebih awal dari tanggal acuan. CLAMP_ZERO menyertakannya; jika C2 memakai NEED_DATE, jarak tanggal kebutuhan negatif diperlakukan 0 hari. Jika dasar C2 WAITING_DAYS, C2 tetap memakai lama menunggu dan tidak diganti rating tertinggi secara paksa. Kebijakan ini dipilih pengguna dan disimpan pada batch, bukan perubahan global aturan perusahaan.

## Seleksi dan sumber rating

Hanya status VERIFIED saat snapshot database dibuat yang menjadi kandidat; status draft/diajukan/diperiksa/dikembalikan/disetujui/ditolak tidak dimasukkan. Maksimal 500 kandidat per run; lebih banyak ditolak 422 TOO_MANY_CANDIDATES dan perlu dipersempit filter. Tidak ada pemotongan diam-diam. Kandidat kosong menghasilkan 422 NO_CANDIDATES tanpa riwayat kosong. Jika semua kandidat gagal syarat, batch tetap menyimpan daftar alasan dengan rankedCount=0.

Kandidat perlu audit VERIFY terbaru dengan performedAs=CHECKER dan revision yang sama dengan record. Hubungan bagian/jenis transaksi harus sesuai. Data tanpa bukti Checker, snapshot kondisi yang tidak sesuai, tanggal lewat yang dikecualikan atau rating tidak terpetakan masuk daftar excluded beserta alasan, tanpa skor nol/posisi palsu.

| Kriteria | Rating                                                                                                                                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1       | importanceScore 1-5 dari master jenis transaksi pada saat hitung                                                                                                                                                                                        |
| C2       | Aturan C2 aktif pada saat hitung. NEED_DATE memakai selisih tanggal kebutuhan terhadap referenceDate; WAITING_DAYS memakai selisih referenceDate terhadap tanggal pengajuan terakhir dalam WIB. Nilai menunggu negatif/tidak tersedia tidak diperingkat |
| C3       | impactSelection.score pada data yang diverifikasi Checker; harus sesuai snapshot audit                                                                                                                                                                  |
| C4       | Rating aturan nominal aktif yang mencakup amount, dibandingkan sebagai integer sen tanpa pembulatan Number                                                                                                                                              |
| C5       | substituteSelection.score pada data yang diverifikasi Checker; harus sesuai snapshot audit                                                                                                                                                              |

Hanya kriteria yang disertakan pada model aktif yang dihitung. C3/C5 tidak diberi rating baru dari master yang berubah setelah verifikasi. C1, C2 dan C4 adalah master/rentang pada saat run, disimpan bersama hasil. Rentang memakai batas bawah inklusif dan atas eksklusif; tepat satu aturan harus cocok. Arah preferensi nominal/rating mengikuti master, bukan hardcode.

## Model dan skor

Profil bobot menggunakan mesin Fuzzy AHP Buckley proyek yang sudah ada, dengan methodVersion yang didukung. Backend menghitung ulang bobot dari criteria/answers model ACTIVE dan memeriksa konsistensi; tidak memakai persentase dari client atau fallback bobot sama. Snapshot menyimpan matriks, hasil konsistensi, bobot, jawaban dan metadata model. Lihat [Metode Fuzzy AHP](fuzzy-ahp-method.md).

Tahap pemeringkatan memakai agregasi rating terpisah, methodId `PRIKAS-WEIGHTED-RATING-1`:

- Normalisasi rating r: r / 5 untuk skala tetap 1-5.
- Kontribusi kriteria: bobot akhir Fuzzy AHP x rating normal.
- Skor akhir: jumlah kontribusi seluruh kriteria model (skala 0-1, ditampilkan persen).

Skala tetap menjaga skor tidak berubah hanya karena filter kandidat berubah. Peringkat memakai key round(score x 10^12), bukan persen yang dibulatkan di layar. Key sama mendapat ranking kompetisi 1,1,3. Urutan tampilan dalam seri memakai tanggal kebutuhan lebih awal, waktu pengajuan, lalu ID; urutan tampilan tidak mengubah ranking seri. Ini pembobotan Fuzzy AHP dilanjutkan agregasi rating, bukan Chang extent analysis, bukan proses fuzzy baru, dan bukan probabilitas/keputusan pencairan.

Pembanding manual lima bobot sama (.2): rating [5,5,5,1,5] menghasilkan .84 (84%); [5,1,1,5,1] menghasilkan .52 (52%). Dua alternatif dengan .84 sama-sama rank 1 dan .52 mendapat rank 3. Ini fixture pengujian, bukan hasil bisnis hardcode.

## Snapshot dan transaksi

Migration `202611300003-priority-batches.cjs` menambah priority_batches. Metadata memuat model/version, tanggal acuan, kebijakan, jumlah kandidat/ranked/excluded, total nominal string, nama pembuat dan timestamp UTC. JSON snapshot memuat filter, model lengkap, aturan rating saat hitung, fakta tiap kandidat, identitas/waktu Checker, rating normal dan kontribusi, skor/rank serta alasan pengecualian.

Read dan insert batch berada dalam satu transaksi REPEATABLE READ. Snapshot lama tidak dihitung ulang saat status pengajuan, bobot atau master berubah. FK RESTRICT melindungi model dan pembuat yang dirujuk hasil historis. Nominal total dijumlahkan via BigInt sen lalu diserialisasi string. Tidak ada update status request, aktivasi model atau pencairan pada operasi hitung.

Halaman riwayat memakai metadata ringan; snapshot penuh dimuat saat dibuka. Tautan ke Approval menampilkan kondisi terkini dan tetap melewati otorisasi tahap/revisi, sehingga data historis tidak menjadi dasar mutasi otomatis. Sebagian data snapshot dapat berbeda dari master/status sekarang; versi dan waktu hitung selalu ditampilkan.

## Pengujian

Unit mencakup contoh manual, competition rank, aturan hari/nominal, batas 7/8 hari, kebijakan tanggal lewat, sumber waktu, revisi Checker dan kesetaraan JSON. Integrasi HTTP/MariaDB mencakup hak akses, tidak ada model aktif, konfigurasi tidak lengkap, filter, peringkat 84%/52%, status final dikecualikan, snapshot immutable dan penolakan input skor palsu. Model aktif/rating/permohonan pengujian disiapkan dalam transaksi yang selalu rollback; konfigurasi kerja dan model aktif pengguna dipertahankan. Tidak ada seed prioritas/keputusan permanen atau dependensi baru.

### Skala TFN v2

Jalankan `npm run migrate` untuk memperbarui Draft yang belum pernah aktif ke `buckley-tfn-centroid-v2` sesuai tabel proyek (3 Desember 2026). Jawaban tetap disimpan; hasil Draft harus dihitung ulang. Model yang pernah aktif dan snapshot prioritas tetap memakai hasil historisnya. Untuk memakai tabel baru pada model lama: Versi Draft Baru -> Hitung -> Aktifkan. Profil lama tidak dapat dipakai menghitung prioritas baru.
