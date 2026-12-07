module.exports = [
  {
    code: 'PEMOHON',
    name: 'Pemohon',
    description: 'Mengajukan dan melihat kebutuhan milik sendiri.',
    menus: ['Dashboard', 'Permohonan'],
  },
  {
    code: 'KEUANGAN',
    name: 'Keuangan',
    description:
      'Memantau dan memeriksa pengajuan serta melihat rekomendasi prioritas.',
    menus: [
      'Dashboard',
      'Permohonan',
      'Approval & Koreksi',
      'Prioritas Pengajuan',
    ],
  },
  {
    code: 'ADMINISTRATOR',
    name: 'Administrator',
    description:
      'Mengakses semua menu, membuat permohonan, monitoring, serta mengelola konfigurasi dan akun. Dapat memverifikasi, mengoreksi fakta, dan mengambil keputusan approval.',
    menus: [
      'Dashboard',
      'Permohonan',
      'Approval & Koreksi',
      'Prioritas Pengajuan',
      'Kriteria & Bobot',
      'Aturan Rating Kriteria',
      'Master Dampak & Pengganti',
      'Master Jenis Transaksi',
      'Master Divisi/Bagian',
      'Pengguna & Hak Akses',
    ],
  },
];
