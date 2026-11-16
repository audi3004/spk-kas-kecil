# Seed rating simulasi - disetujui untuk data awal

PROJECT_BRIEF.md bagian 7 hanya memberi contoh urgensi 0-7 hari tinggi, 8-14 hari sedang, lebih dari 14 hari rendah. Brief menyatakan batas nominal/rating belum final dan asumsi nominal lebih besar lebih diprioritaskan perlu divalidasi. Usulan tambahan telah disetujui pemilik proyek untuk seed simulasi lokal, bukan kebijakan final perusahaan.

| Kriteria     | Usulan kondisi dan rating                                                                    |
| ------------ | -------------------------------------------------------------------------------------------- |
| C2 Waktu     | 0-7 hari: 5; 8-14 hari: 3; mulai 15 hari: 1. Dasar NEED_DATE, satu tanggal acuan batch       |
| C3 Dampak    | Ringan: 1; sedang: 3; berat/menghambat kegiatan: 5                                           |
| C4 Nominal   | <Rp100 ribu: 1; Rp100-<500 ribu: 2; Rp500 ribu-<1 juta: 3; Rp1-<2 juta: 4; mulai Rp2 juta: 5 |
| C5 Pengganti | Pengganti layak tersedia: 1; tersedia tetapi terbatas: 3; tidak ada pengganti layak: 5       |

Hanya batas rentang C2 berasal dari brief. Rating angka C2, seluruh kondisi/rating C3/C5, serta batas/rating/arah C4 merupakan usulan tambahan yang telah disetujui untuk simulasi lokal. Keterangan setiap aturan diberi label simulasi. Kebijakan tanggal kebutuhan yang sudah lewat tidak ditentukan di sini.

Data berada di backend/database/data/rating-criteria.cjs, dengan seeder aktif backend/database/seeders/202611130005-rating-rules.cjs. Jalankan `npm run seed:rating-criteria` setelah migration. Runner memeriksa riwayat dan aman dipanggil ulang. Data hanya diisi pada kriteria yang benar-benar belum dikonfigurasi (revision 0, tanpa aturan/dasar waktu/pengubah). Data yang sudah diedit atau dikosongkan pengguna dipertahankan. Setiap keterangan tetap diberi label simulasi. Tidak ada mesin Fuzzy AHP atau aktivasi model.
