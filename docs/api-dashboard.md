# Dashboard pengambilan keputusan

## GET /api/v1/dashboard

Memerlukan sesi aktif dan izin menu dashboard. Query scope, userId atau filter lain tidak diterima (422). Scope ditentukan server menggunakan hak akses saat ini. Respons `{data:{generatedAt,businessDate,timeZone,requests,readiness}}` memakai waktu UTC untuk timestamp dan Asia/Jakarta untuk hari/bulan bisnis. Cache-Control no-store mengikuti kebijakan API.

Dashboard dibangun melalui route/controller/service/repository/domain. Query agregasi dan daftar dibaca dalam satu transaksi read-only dengan isolation REPEATABLE READ, sehingga ringkasan konsisten selama pemuatan. Semua data finansial berupa string desimal; penjumlahan lintas status memakai BigInt dalam satuan sen. Tidak ada seed data dashboard, perubahan workflow, migration atau paket tambahan.

## Hak akses

- Pemohon atau hak akses requests dengan scope OWN melihat miliknya sendiri.
- Hak akses requests dengan scope ALL atau approvals melihat seluruh pemohon sesuai izin yang sama dengan API permohonan.
- Izin dashboard saja tidak membuka data permohonan: requests=null jika tidak memiliki requests/approvals.
- Kesiapan model hanya tersedia bagi pemilik izin weights. Aturan rating tersedia bagi ratings (C2-C5) atau conditions (C3/C5 saja). Jumlah pengguna/hak akses hanya tampil jika masing-masing izin users/roles diberikan.
- Tautan dan tombol tindak lanjut ditawarkan sesuai menu, sementara endpoint detail/mutasi tetap menerapkan otorisasi dan tahap Checker/Approver.

## requests

| Field             | Makna                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| scope             | OWN atau ALL                                                                                                                          |
| statuses          | Tujuh status dengan count dan amount, termasuk status kosong bernilai 0                                                               |
| total             | Semua record dalam scope, termasuk draf                                                                                               |
| submitted         | Semua record selain DRAFT, berdasarkan status saat ini                                                                                |
| pending           | SUBMITTED, UNDER_REVIEW, RETURNED dan VERIFIED                                                                                        |
| deadlines.overdue | Pending dengan neededDate sebelum hari bisnis                                                                                         |
| deadlines.dueSoon | Pending dengan neededDate hari ini hingga 7 hari berikutnya, inklusif                                                                 |
| due               | Maksimal 8 pending yang lewat tanggal atau dibutuhkan dalam 7 hari, urut tanggal kebutuhan dan waktu dibuat                           |
| taskKind          | CHECKER / APPROVER / APPLICANT / READ_ONLY                                                                                            |
| taskCount, tasks  | Jumlah dan maksimal 6 record antrean, urut waktu pengajuan terakhir atau pembuatan                                                    |
| monthly           | Enam bulan kalender sampai bulan berjalan, count dan amount berdasarkan createdAt dalam WIB, termasuk draf; bulan kosong bernilai nol |
| divisions         | Maksimal 5 bagian, tanpa draf, jumlah/nominal diajukan dan diproses; urut banyak pending lalu total record                            |

Antrean Checker mencakup SUBMITTED/UNDER_REVIEW, Approver mencakup VERIFIED. Antrean ini berdasarkan status; data valid lama tetap dapat memerlukan verifikasi ulang sesuai audit tahap Checker pada API keputusan. Antrean pemohon mencakup RETURNED/DRAFT dan selalu dibatasi pemilik, termasuk jika ia mempunyai akses baca ALL. READ_ONLY tidak mempunyai antrean tindakan.

Setiap row daftar memuat id, userId, name, status, amount string, neededDate, applicantName, divisionName, submittedAt, createdAt, daysUntilNeed dan waitingDays. waitingDays dihitung dari submittedAt terakhir atau createdAt terhadap generatedAt, bukan SLA pemeriksaan. Nilai masa depan ditampilkan minimal 0 pada UI. Tanggal kebutuhan sudah lewat bukan batas waktu approval otomatis atau aturan penolakan.

## readiness

Field hanya disertakan jika diizinkan. model berisi metadata model aktif atau null. criteria berisi jumlah aturan total/aktif per kriteria. users/roles berisi total dan activeCount. Akun aktif memperhitungkan active pengguna dan active role. Ketersediaan model/aturan hanya menunjukkan konfigurasi, tidak mengklaim bahwa peringkat telah dihitung.

## Tampilan dan tindak lanjut

Kartu menampilkan jumlah diajukan, masih diproses, menunggu Checker, menunggu Approver, disetujui dan perlu koreksi. Tabel kebutuhan mendesak berdasarkan tanggal diberi keterangan eksplisit bahwa ini bukan peringkat Fuzzy AHP. Nominal disetujui bukan saldo kas/pencairan. Distribusi status memakai seluruh record; tren menyatakan tanggal dibuat sebagai dasar agar tidak disalahartikan sebagai tanggal keputusan.

Dashboard menyediakan perbarui data, indikator waktu pembaruan, loading, error dan keadaan kosong. Saat pembaruan gagal, data sebelumnya tetap terlihat dengan peringatan dan timestamp lama. Detail bisa dibuka baca saja; tautan tindak lanjut membawa status dan detail ke Permohonan/Approval. Kedua halaman menerima parameter status yang di-whitelist serta detail UUID; otorisasi record tetap dijalankan di API.

## Pengujian

Integrasi MariaDB menggunakan fixture sementara yang dibersihkan: scope OWN/ALL, role tanpa data permohonan, pembatasan konfigurasi, nominal di atas presisi Number, batas tanggal 0/7/8 hari, penolakan query scope/userId, akhir bulan UTC/WIB, antrean pribadi pada scope ALL, serta snapshot ringkasan. Unit domain menguji kalender, nominal presisi dan status nol. Tidak ada pemeringkatan, pencairan, target anggaran atau perbandingan persentase buatan.
