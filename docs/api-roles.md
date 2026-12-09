# Master Hak Akses

## API

Semua endpoint `/api/v1/roles` memerlukan sesi aktif dan menu roles. GET / mengembalikan `{data:[role]}`. GET /catalog memberi katalog menu `{key,label,group}`. POST / membuat hak akses (201). PUT /:code mengganti pengaturan (200), wajib revision terbaru. DELETE /:code memakai body `{revision}` (204); role yang dipakai akun atau bawaan tidak dapat dihapus. Kode 3-32 karakter uppercase/angka/underscore, diawali huruf, bersifat tetap.

Field create: code, name (maks 80), description (maks 500), menuKeys (whitelist unik, minimal satu), requestScope OWN/ALL, canCreateRequests boolean, active boolean, approvalStage NONE/CHECKER/APPROVER. Update sama tanpa code, ditambah revision integer. Izin menu mengatur tindakan modul; cakupan dan kepemilikan membatasi record permohonan. Menu `ratings` memberi akses pengaturan C1-C5, termasuk API jenis transaksi dan skala kepentingan. Kunci lama `conditions`/`transactionTypes` disatukan ke `ratings` melalui migration, dengan revisi role/pengguna dinaikkan dan sesi terkait dicabut. Pengguna memilih role dari database, termasuk role baru; tidak ada enum tiga role tetap pada validasi akun.

Administrator bawaan tidak dapat diubah/dihapus dan selalu memiliki menu pengelolaan. Hak akses yang sedang dipakai aktor tidak dapat diedit sendiri. Perubahan role menaikkan revisi pengguna terkait dan mencabut sesi, sehingga login dan refresh tidak memakai izin lama. Middleware membaca izin dari database melalui profil sesi, bukan role dari body/JWT atau localStorage. Sidebar dan routing memakai menuKeys yang sama. Pengguna tanpa Dashboard diarahkan ke menu pertama yang diizinkan setelah sesi pulih.

## Dua tahap approval

approvalStage berlaku hanya jika menu approvals diberikan:

| Nilai    | Kewenangan                                                                  |
| -------- | --------------------------------------------------------------------------- |
| NONE     | Membaca antrean/detail/riwayat, tanpa tindakan                              |
| CHECKER  | Mulai pemeriksaan, koreksi C3/C5, kembalikan kepada pemohon, nyatakan valid |
| APPROVER | Setujui/tolak VERIFIED, tanpa mengubah kriteria                             |

Tidak ada nilai BOTH. Bawaan KEUANGAN adalah CHECKER dan ADMINISTRATOR adalah APPROVER. Role custom lama memakai NONE sampai ditetapkan eksplisit. Menu roles/users tetap terpisah dari kewenangan approval. Checker dan Approver wajib pengguna berbeda, termasuk jika role seseorang berubah setelah pemeriksaan.

Migration role-permissions menambah pengaturan menu/cakupan; migration checker-approver menambah approval_stage tanpa mengubah keputusan final/histori. Seeder Superadmin mengisi baseline role pada instalasi baru tanpa menimpa pengaturan role yang sudah ada. Test database memakai fixture sementara, bukan akun permanen.

## Izin Prioritas Pengajuan

Menu priorities mengizinkan perbandingan lintas pemohon terverifikasi dan pembuatan/baca snapshot riwayat. Ini tidak memberikan izin CRUD master atau mutasi pengajuan. Role dengan scope requests OWN tetap dapat membandingkan lintas pemohon jika priorities diberikan eksplisit, sesuai tujuan menu Keuangan. Koreksi/keputusan tetap membutuhkan approvals dan approvalStage yang sesuai.
