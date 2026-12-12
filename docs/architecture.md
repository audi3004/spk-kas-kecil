# Arsitektur fondasi

Satu npm workspace: React/Vite di frontend, Express/CommonJS di backend. Route ? middleware/validator ? controller ? service ? repository ? Sequelize ? MariaDB. App Express menerima dependency service untuk pengujian tanpa mengganti dialect produksi. Domain disediakan untuk aturan murni tahap berikutnya.

Role merupakan foreign key pengguna. Sesuai arahan terbaru, Administrator dapat membuka semua menu dan membaca monitoring lintas pemohon; Administrator dan Keuangan juga dapat memverifikasi, mengubah fakta dampak/pengganti dan mengambil keputusan sesuai arahan terbaru. API access/{pemohon,keuangan,administrator} adalah probe izin nyata, bukan implementasi transaksi bisnis. Middleware kepemilikan tersedia untuk digunakan pada record dari repository ketika fitur record dibangun. Endpoint record bisnis menggunakan pemeriksaan role dan kepemilikan di service.

JWT akses 10 menit, hanya di memori browser. Refresh JWT 7 hari di cookie HttpOnly, path /api/v1/auth. JWT HS256 dengan issuer/audience dan tipe terpisah; hash SHA-256 refresh tersimpan pada sesi. Rotasi mengunci row sesi di transaksi. Token lama yang dipakai kembali mencabut sesi; pencabutan dikomit sebelum mengembalikan 401. Masa sesi absolut tidak diperpanjang rotasi. Logout mencabut sesi sehingga access token juga langsung ditolak. Pengguna aktif dan role dibaca dari database pada setiap request.

Origin wajib cocok allowlist pada POST login/refresh/logout, termasuk request tanpa Origin ditolak. Topologi awal same-origin melalui proxy Vite/reverse proxy, SameSite=Lax. Jangan menambahkan origin wildcard atau null. SameSite=None memerlukan Secure dan kajian CSRF tambahan sesuai topologi sebelum deployment. Proxy dipercaya berdasarkan jumlah hop eksplisit.

Frontend menggunakan Axios terpusat, refresh single-flight, satu retry pada 401; Context untuk sesi dan tampilan. Konfigurasi menu menentukan route dan izin UI. Backend tetap otoritatif. Tidak ada token atau kredensial di localStorage; hanya preferensi tampilan.

PrimeReact 10 styled mode menggunakan stylesheet Lara blue/teal light/dark dari paket lokal, diganti lewat link setelah selesai dimuat. Rem root 10/12/14/16/18px (Normal 14px) memengaruhi overlay di body. Tailwind 3 preflight dimatikan; urutan layer base, primereact, utilities. Warna konten memakai variabel tema PrimeReact. Sidebar desktop dapat diperkecil, mobile memakai Sidebar drawer.

Timestamp audit UTC; tampilan bisnis kelak Asia/Jakarta. DATE dan DECIMAL baru ditambahkan saat kebutuhan bisnis disepakati. Tidak ada sync alter/force. MariaDB DDL melakukan implicit commit; migration awal harus dijalankan pada skema baru dan kegagalan parsial ditinjau sebelum rerun. Seeder eksplisit, transaksi untuk akun/role, tidak menimpa akun yang username-nya sudah ada.

## Master jenis transaksi

TransactionType belongsTo Division (RESTRICT delete) dan ImportanceLevel (score 1-5 sebagai key referensi tetap). Endpoint tabel mengembalikan metadata pagination serta relasi bagian/kepentingan; query filter dan sort di-whitelist. API CRUD tetap melalui validator, controller, service dan repository. API referensi hanya baca, tersedia bagi Administrator. Rating jenis transaksi untuk C1 tidak menjadi bobot Fuzzy AHP dan tidak dihitung/di-normalisasi pada tahap master data.

## Konfigurasi rating C2-C5

RatingCriterion memiliki banyak RatingRule. Katalog sistem tetap, aturan editable sebelum fitur pengajuan/penilaian dibuat. Snapshot historis/versi model aktif belum tersedia. PUT mengganti daftar dalam transaksi dengan lock dan pemeriksaan revision untuk mencegah lost update. Validasi murni ada di domain/ratingConfig.js; rentang uang dikirim string desimal, disimpan DECIMAL(18,2) dan dibandingkan sebagai BigInt sen. Tidak ada arah benefit/cost atau rating awal yang ditanamkan. C2 menyimpan pilihan basis waktu eksplisit, tanpa menghitung selisih tanggal saat ini.

## Model bobot Fuzzy AHP

Domain fuzzyAhp.js murni membentuk pasangan, matriks, eigenvector/CR, TFN geometric mean, centroid dan normalisasi. Service mengelola siklus model/transaksi; repository hanya mengakses WeightModel dan WeightModelState. Singleton state mengalokasikan versi dan pointer aktif secara serial; read aktif menggunakan satu join. Snapshot hasil published dikunci secara aturan service, model pengganti melalui clone. Validasi HTTP tidak menerima persentase bobot/status/hasil manual. Referensi dan profil tersimpan bersama hasil; perubahan profil berikutnya harus memakai versi metode baru.

## Identitas login username

Autentikasi menerima username, menormalkan input ke lowercase dan memakai indeks unik username yang case-insensitive pada MariaDB. Email kontak nullable dan tidak diterima sebagai field login. Profil menyertakan username. Bootstrap Superadmin membaca kredensial dari environment lokal, hashing bcrypt 12 dan menjaga akun existing pada rerun. Tiga akun demo awal dinonaktifkan dan seluruh sesi mereka dicabut; id historis tidak dihapus. Tes integrasi menyediakan fixture akun tiga role dengan kredensial acak dan cleanup, sehingga lingkungan aplikasi tidak memerlukan akun demo aktif.

## Manajemen pengguna dan perubahan akses

UserService mengelola pembuatan, update dan reset password. UserRepository membatasi attributes publik pada daftar/detail. Mutasi memakai transaksi, revisi target dan mutex row role Administrator; aktor diverifikasi ulang di dalam transaksi. Proteksi role/status diri sendiri menjaga akses Administrator. Username/role/status/password yang berubah mencabut sesi. Login mengunci akun dan membandingkan hash/revisi snapshot sebelum insert sesi untuk menghindari race dengan reset. Rotasi refresh memakai pembaca User dalam transaksi sesi yang sama. Hak akses tetap berdasarkan tiga role tetap, bukan permission custom per akun.

## Permohonan

RequestController -> RequestService -> RequestRepository -> Request menjaga pembagian lapisan. Identitas pemohon berasal dari sesi, field body di-whitelist. Mutasi draf memakai transaksi, row lock dan revision untuk konflik edit serentak; Administrator tetap hanya memutasi miliknya. Monitoring dan detail lintas pemohon memakai role Keuangan/Administrator. Master baca untuk form tersedia melalui endpoint options khusus, tanpa membuka API CRUD master kepada Pemohon. Semua relasi menggunakan FK RESTRICT. Nominal DECIMAL diserialisasi string melalui bigNumberStrings pada driver MariaDB. Workflow requestWorkflow mengendalikan transisi pengajuan, pemeriksaan, pengembalian, verifikasi dan keputusan. Penilaian/peringkat tetap terpisah.

## Approval, fakta dan audit

POST /requests/:id/review memeriksa Administrator/Keuangan pada route dan service. Validator strict membatasi input pemeriksaan menjadi tindakan, revisi, catatan, dampak dan kondisi pengganti. Field finansial/identitas tidak dapat diubah melalui review. Domain requestWorkflow memisahkan aturan transisi dari ORM/UI. Perubahan fakta sesudah valid membatalkan validasi; persetujuan hanya terhadap fakta yang terakhir diverifikasi. Mutasi dan RequestEvent ditulis atomik, dikunci per Request dan dilindungi revisi optimistis. Snapshot sebelum/sesudah menjaga fakta pemohon maupun perubahan pemeriksa, termasuk data lama yang belum memiliki audit pengajuan awal. Riwayat dibaca dengan otorisasi detail request yang sama. Koreksi pemohon tetap hanya pada record milik sendiri berstatus RETURNED, dan tidak dapat dihapus. Tidak ada perhitungan rating/ranking, pencairan, atau pembukaan ulang keputusan final.

## Master kondisi dan snapshot kategori

C3/C5 memakai RatingRule sebagai satu sumber pilihan, dengan active boolean. Menu master khusus merupakan editor terfokus dari RatingCriteria yang sama. Options baca Pemohon/Keuangan berisi pilihan aktif dan keterangan; API mutasi master tetap Administrator. Request menyimpan ID pilihan dan snapshot JSON terpisah dari label legacy. Service menolak ID lintas kriteria/tidak aktif serta rating/label kiriman client. Resolusi master memakai lock kriteria lalu rule secara konsisten C3 kemudian C5; PUT master mengunci kriteria yang sama sehingga pembacaan tidak bertabrakan dengan penggantian aturan. Record lama/terminal dan audit tidak diubah otomatis oleh master. Bobot Fuzzy AHP dan scoring akhir tidak dijalankan oleh perubahan ini.

## Tahap pemeriksaan dan keputusan

Role.approvalStage NONE/CHECKER/APPROVER dibawa dalam profil autentikasi. Service request memeriksa canCheck/canApprove setelah izin menu, sebelum transaksi mutasi. Validator memisahkan payload Checker yang dapat membawa pilihan kriteria dari payload keputusan yang hanya menerima action/revision/note. APPROVE/REJECT memeriksa VERIFIED serta audit Checker terbaru dan aktor berbeda. Riwayat menyimpan performedAs dalam snapshot, sehingga perubahan role aktor kemudian tidak menghapus konteks tahap. Default Administrator tetap penuh untuk menu administrasi tetapi tidak memiliki kewenangan Checker.

## Dashboard

DashboardController -> DashboardService -> DashboardRepository menyediakan agregat baca saja dengan transaksi REPEATABLE READ. Domain dashboard menangani kalender Jakarta, penjumlahan string desimal via BigInt dan pengisian status/bulan kosong. Query menggunakan parameter dari sesi server, bukan scope/userId client. Agregat/deskripsi dinamis mengikuti izin menu; role tanpa requests/approvals tidak memperoleh agregat permohonan. Antrean koreksi pribadi tetap memakai userId walaupun scope baca ALL. Timestamp parameter raw SQL diformat eksplisit UTC sebelum replacement agar tidak bergeser mengikuti zona waktu host. Metadata model/aturan/pengguna/role dibatasi izin modul masing-masing.

## Prioritas Pengajuan

PriorityService membaca model aktif, aturan dan kandidat dalam transaksi REPEATABLE READ, menghitung ulang bobot melalui domain fuzzyAhp lalu mengagregasi rating melalui domain priority. C3/C5 memakai snapshot audit Checker; C1/C2/C4 memakai master saat hitung. Prioritas hanya memproses VERIFIED dengan revisi audit yang cocok; data tidak layak dikembalikan sebagai excluded. Semua input/filter di-whitelist dan query literal LOCATE memakai parameter. PriorityBatch menyimpan snapshot immutable dan metadata ringan; model/user yang dirujuk dilindungi FK. Halaman dimuat terpisah dan memisahkan formulir hitung, hasil, rincian kontribusi serta riwayat. Tidak ada mutasi request/keputusan pada proses peringkat.
