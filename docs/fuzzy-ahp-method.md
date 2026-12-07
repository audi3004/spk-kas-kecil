# Profil metode Fuzzy AHP PRIKAS

Profil `buckley-tfn-centroid-v2` memakai tabel TFN yang diberikan pemilik proyek pada 3 Desember 2026. Cakupan: pembobotan kriteria melalui satu kuesioner Administrator, bukan perhitungan peringkat/persetujuan pengajuan. Belum ada dokumen metodologi skripsi lain yang diberikan; jangan mengklaim profil ini identik dengan formula/tabel dalam skripsi. Perubahan metodologi harus membuat profil/versi baru.

## Skala proyek

Saaty crisp integer 1-9. Jawaban menentukan kriteria kiri/kanan yang lebih penting, atau sama penting. Sama penting adalah 1. Nilai perbandingan balik dibuat sistem. Lima kriteria menghasilkan 10 pasangan; subset 2-5 kriteria menghasilkan n(n-1)/2 pasangan.

| Skala modal | Makna perbandingan                    | TFN (l,m,u) |
| ----------- | ------------------------------------- | ----------- |
| 1           | Sama penting                          | (1,1,1)     |
| 2           | Antara sama dan sedikit lebih penting | (1,2,4)     |
| 3           | Sedikit lebih penting                 | (1,3,5)     |
| 4           | Nilai antara skala 3 dan 5            | (2,4,6)     |
| 5           | Lebih penting secara kuat             | (3,5,7)     |
| 6           | Nilai antara skala 5 dan 7            | (4,6,8)     |
| 7           | Sangat lebih penting                  | (5,7,9)     |
| 8           | Nilai antara skala 7 dan 9            | (6,8,10)    |
| 9           | Memiliki kepentingan ekstrem          | (7,9,11)    |

Tabel ditetapkan pemilik proyek pada 3 Desember 2026. Batas atas TFN skala 8 dan 9 adalah 10 dan 11; intensitas kuesioner tetap 1-9. Kebalikan TFN `(l,m,u)` adalah `(1/u,1/m,1/l)`; diagonal `(1,1,1)`.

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

DRAFT boleh diubah dan menyimpan jawaban parsial. Hitung memerlukan semua pasangan. Hasil tidak konsisten tetap dapat dilihat untuk perbaikan, tetapi tidak dapat diaktifkan. Maksimal satu model ACTIVE. Aktivasi/nonaktivasi dan alokasi nomor versi memakai lock row singleton; revisi model mencegah lost update. Model yang pernah aktif immutable meskipun kemudian INACTIVE; gunakan clone ke draft baru. Model inactive dengan profil metode terbaru dan hasil valid dapat diaktifkan kembali. Saat tidak ada model aktif, endpoint active mengembalikan null. Tidak ada model/bobot aktif otomatis. Contoh jawaban simulasi dapat di-seed sebagai Draft sesuai izin pemilik proyek, dan dapat diganti sebelum aktivasi.

Pemilihan/nonaktif kriteria berlaku per model; kriteria yang tidak disertakan tidak memiliki bobot pada model itu. Hal ini tidak menghapus master/rating atau mengubah hasil model lama. Snapshot rating dan data pengajuan pada hasil peringkat akan ditambahkan saat fitur penilaian dibuat; fitur ini baru menyimpan snapshot model pembobotan.

## Pembanding manual dua kriteria

Untuk C1 lebih penting dari C2 dengan nilai 3: TFN maju (1,3,5), balik (1/5,1/3,1). Geometric means adalah (1,sqrt(3),sqrt(5)) dan (1/sqrt(5),1/sqrt(3),1). Bobot fuzzy C1 (0.309016994374947,0.75,1.545084971874737), centroid 0.868033988749895. Bobot akhir C1 0.707005944193630, C2 0.292994055806370; CR=0. Ini pembanding pengujian, bukan jawaban responden.

## Contoh awal yang dapat disesuaikan

Kriteria default C1-C5 bersumber dari brief. Jawaban default tidak tersedia di brief sehingga pemilik proyek mengizinkan contoh yang dinilai sesuai. Contoh menempatkan C2/C3 di atas C1/C5, dan C4 terendah, melalui rasio relatif [2,4,4,1,2]. Sepuluh perbandingan memakai intensitas 1/2/4 atau kebalikannya sehingga matriks crisp konsisten. Hasil Fuzzy AHP tetap dihitung dengan profil di atas; ini bukan persentase manual atau hasil responden ahli. Model default berstatus Draft dan tidak mengubah model aktif. Penyesuaian/aktivasi tetap dilakukan Administrator.

Draft yang belum pernah aktif boleh dihapus setelah konfirmasi. Model yang pernah aktif tetap immutable dan tidak dapat dihapus. Parent draft yang masih dirujuk model turunan dilindungi FK RESTRICT agar provenance model tidak menggantung.

## Tahap agregasi rating pengajuan

Modul Prioritas Pengajuan sekarang menyimpan snapshot model di atas bersama rating/fakta terverifikasi dan tanggal acuan. Pembobotan tetap Buckley; pemeringkatan adalah agregasi bobot x (rating/5), bukan rumus fuzzy tambahan. Kontrak dan pembanding manual tersedia pada [API Prioritas](api-priorities.md). Contoh model awal tetap Draft dan tidak diaktifkan otomatis oleh fitur ini.

## Perubahan profil v2

Migration memindahkan hanya Draft yang belum pernah aktif ke v2, mempertahankan jawaban, menghapus cache hasil dan menaikkan revisi. Model yang pernah aktif serta snapshot peringkat tetap utuh. Model v1 harus disalin melalui Versi Draft Baru, dihitung ulang, lalu diaktifkan secara eksplisit.
