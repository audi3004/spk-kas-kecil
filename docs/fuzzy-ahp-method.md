# Profil metode Fuzzy AHP PRIKAS

Profil `buckley-tfn-centroid-v1` ditetapkan sebelum mesin hitung diimplementasikan. Cakupan: pembobotan kriteria melalui satu kuesioner Administrator, bukan perhitungan peringkat/persetujuan pengajuan. Belum ada dokumen metodologi skripsi lain yang diberikan; jangan mengklaim profil ini identik dengan formula/tabel dalam skripsi. Perubahan metodologi harus membuat profil/versi baru.

## Skala proyek

Saaty crisp integer 1-9. Jawaban menentukan kriteria kiri/kanan yang lebih penting, atau sama penting. Sama penting adalah 1. Nilai perbandingan balik dibuat sistem. Lima kriteria menghasilkan 10 pasangan; subset 2-5 kriteria menghasilkan n(n-1)/2 pasangan.

| Crisp | TFN (l,m,u) |
| ----- | ----------- |
| 1     | (1,1,1)     |
| 2     | (1,2,3)     |
| 3     | (2,3,4)     |
| 4     | (3,4,5)     |
| 5     | (4,5,6)     |
| 6     | (5,6,7)     |
| 7     | (6,7,8)     |
| 8     | (7,8,9)     |
| 9     | (8,9,9)     |

Ini skala TFN operasional PRIKAS (?1 dibatasi 1-9, dengan identitas 1 yang tepat), bukan satu-satunya skala fuzzy atau tabel yang diklaim wajib dari Buckley. Kebalikan TFN `(l,m,u)` adalah `(1/u,1/m,1/l)`; diagonal `(1,1,1)`. Untuk sama penting digunakan identitas, sehingga pilihan arah tidak menimbulkan bias saat nilainya 1.

## Konsistensi crisp

Bentuk A, a_ii=1, a_ji=1/a_ij. Cari vektor eigen utama melalui power iteration, normalisasi jumlah vektor setiap iterasi; toleransi perubahan L1 1e-13, maksimal 10000 iterasi. lambda_max = rata-rata `(A*w)_i/w_i`. CI = max(0,(lambda_max-n)/(n-1)); CR = CI/RI. Untuk n=2 CR=0 karena matriks resiprokal dua kriteria konsisten. RI yang dipilih: n=2:0, n=3:0.58, n=4:0.90, n=5:1.12 (kolom ORNL-PITT dalam tabel perbandingan pada artikel Mathematics, 2024). Nilai RI berbeda antar publikasi; profil menyimpan pilihan ini secara eksplisit.

Aktivasi mensyaratkan CR <= 0.10 dengan toleransi floating 1e-12. Residu eigen maksimum harus <=1e-9, semua angka finite/positif. Nilai yang ditampilkan boleh dibulatkan, keputusan memakai angka penuh.

## Buckley TFN dan centroid

Untuk setiap baris i dan komponen l/m/u, hitung geometric mean r_i = exp(sum(log(a_ij))/n). Jumlahkan komponen semua r_i menjadi (L,M,U). Bobot fuzzy w_i = (r_il/U, r_im/M, r_iu/L). Defuzzifikasi centroid d_i=(w_il+w_im+w_iu)/3; bobot akhir b_i=d_i/sum(d). Total mendekati 1 dalam toleransi 1e-12. Tidak ada Chang extent analysis atau derajat kemungkinan pada profil ini.

Hasil menyimpan matriks crisp/TFN, eigenvector dan konsistensi, geometric means, jumlah komponen, bobot fuzzy, nilai centroid, bobot normal, profil/skalanya dan snapshot kriteria. Bobot bukan nilai statis atau input persentase manual.

## Sumber

- Buckley, J.J. (1985), Fuzzy hierarchical analysis, Fuzzy Sets and Systems 17(3), 233-247, DOI [10.1016/0165-0114(85)90090-9](https://www.sciencedirect.com/science/article/pii/0165011485900909): dasar pembobotan geometric mean fuzzy.
- Fu, Chen & Wang (2020), [Using a Fuzzy Analytic Hierarchy Process to Formulate an Effectual Tea Assessment System](https://www.mdpi.com/2071-1050/12/15/6131), bagian 3.3-3.4: geometric mean, bobot fuzzy dan centroid/normalisasi. Tabel TFN artikel ini berbeda dari pilihan skala proyek; formula yang dirujuk, bukan klaim tabel identik.
- [Consistency Improvement in the Analytic Hierarchy Process](https://www.mdpi.com/2227-7390/12/6/828), Mathematics (2024), Table 3: perbandingan tabel RI dan pengukuran konsistensi. Profil memilih RI 0.58/0.90/1.12.

## Siklus model

DRAFT boleh diubah dan menyimpan jawaban parsial. Hitung memerlukan semua pasangan. Hasil tidak konsisten tetap dapat dilihat untuk perbaikan, tetapi tidak dapat diaktifkan. Maksimal satu model ACTIVE. Aktivasi/nonaktivasi dan alokasi nomor versi memakai lock row singleton; revisi model mencegah lost update. Model yang pernah aktif immutable meskipun kemudian INACTIVE; gunakan clone ke draft baru. Model inactive yang valid dapat diaktifkan kembali. Saat tidak ada model aktif, endpoint active mengembalikan null. Tidak ada model/bobot aktif otomatis. Contoh jawaban simulasi dapat di-seed sebagai Draft sesuai izin pemilik proyek, dan dapat diganti sebelum aktivasi.

Pemilihan/nonaktif kriteria berlaku per model; kriteria yang tidak disertakan tidak memiliki bobot pada model itu. Hal ini tidak menghapus master/rating atau mengubah hasil model lama. Snapshot rating dan data pengajuan pada hasil peringkat akan ditambahkan saat fitur penilaian dibuat; fitur ini baru menyimpan snapshot model pembobotan.

## Pembanding manual dua kriteria

Untuk C1 lebih penting dari C2 dengan nilai 3: TFN maju (2,3,4), balik (1/4,1/3,1/2). Geometric means adalah (sqrt(2),sqrt(3),2) dan (1/2,1/sqrt(3),1/sqrt(2)). Bobot fuzzy C1 kira-kira (0.522407749927483,0.75,1.044815499854966), centroid 0.772407749927483. Setelah centroid kedua baris dinormalisasi, bobot C1 0.742385591585842 dan C2 0.257614408414158; CR=0. Fuzzy upper bound dapat melebihi 1 pada aritmetika interval; yang menjadi bobot akhir adalah hasil normalisasi centroid. Angka ini pembanding pengujian, bukan jawaban/default bobot aplikasi.

## Contoh awal yang dapat disesuaikan

Kriteria default C1-C5 bersumber dari brief. Jawaban default tidak tersedia di brief sehingga pemilik proyek mengizinkan contoh yang dinilai sesuai. Contoh menempatkan C2/C3 di atas C1/C5, dan C4 terendah, melalui rasio relatif [2,4,4,1,2]. Sepuluh perbandingan memakai intensitas 1/2/4 atau kebalikannya sehingga matriks crisp konsisten. Hasil Fuzzy AHP tetap dihitung dengan profil di atas; ini bukan persentase manual atau hasil responden ahli. Model default berstatus Draft dan tidak mengubah model aktif. Penyesuaian/aktivasi tetap dilakukan Administrator.

Draft yang belum pernah aktif boleh dihapus setelah konfirmasi. Model yang pernah aktif tetap immutable dan tidak dapat dihapus. Parent draft yang masih dirujuk model turunan dilindungi FK RESTRICT agar provenance model tidak menggantung.
