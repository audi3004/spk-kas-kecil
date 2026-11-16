export const menus = [
  {
    path: '/dashboard',
    label: 'Dashboard',
    icon: 'pi pi-home',
    roles: ['PEMOHON', 'KEUANGAN', 'ADMINISTRATOR'],
    description: 'Ringkasan ruang kerja sesuai kewenangan Anda.',
  },
  {
    path: '/pengajuan-saya',
    label: 'Permohonan',
    icon: 'pi pi-file-edit',
    roles: ['PEMOHON', 'ADMINISTRATOR'],
    description:
      'Pengajuan milik sendiri, status, riwayat, dan tindak lanjut koreksi.',
  },
  {
    path: '/monitoring-pengajuan',
    label: 'Monitoring Pengajuan',
    icon: 'pi pi-list',
    roles: ['KEUANGAN', 'ADMINISTRATOR'],
    description: 'Pemantauan pengajuan lintas pemohon, pencarian, dan filter.',
  },
  {
    path: '/approval-koreksi',
    label: 'Approval & Koreksi',
    icon: 'pi pi-check-square',
    roles: ['KEUANGAN', 'ADMINISTRATOR'],
    description:
      'Antrean pemeriksaan, catatan koreksi, dan keputusan keuangan.',
  },
  {
    path: '/prioritas-pengajuan',
    label: 'Prioritas Pengajuan',
    icon: 'pi pi-sort-amount-up',
    roles: ['KEUANGAN', 'ADMINISTRATOR'],
    description:
      'Rekomendasi peringkat setelah verifikasi. Hasil tidak otomatis menjadi persetujuan atau pencairan.',
  },
  {
    path: '/kriteria-bobot',
    label: 'Kriteria & Bobot',
    icon: 'pi pi-sliders-h',
    roles: ['ADMINISTRATOR'],
    description:
      'Kuesioner perbandingan kriteria, bobot Fuzzy AHP, konsistensi dan aktivasi versi model.',
  },
  {
    path: '/pengaturan/rating-kriteria',
    label: 'Aturan Rating Kriteria',
    icon: 'pi pi-list-check',
    roles: ['ADMINISTRATOR'],
    description:
      'Atur rating nominal, dampak penundaan, ketiadaan pengganti, dan waktu.',
  },
  {
    path: '/master/jenis-transaksi',
    label: 'Master Jenis Transaksi',
    icon: 'pi pi-tags',
    roles: ['ADMINISTRATOR'],
    description:
      'Jenis transaksi per bagian, contoh penggunaan, dan tingkat kepentingan.',
  },
  {
    path: '/master/divisi-bagian',
    label: 'Master Divisi/Bagian',
    icon: 'pi pi-building',
    roles: ['ADMINISTRATOR'],
    description: 'Kelola kode, nama, dan keterangan divisi atau bagian.',
  },
  {
    path: '/master/pengguna',
    label: 'Pengguna & Hak Akses',
    icon: 'pi pi-users',
    roles: ['ADMINISTRATOR'],
    description: 'Pengelolaan akun, role, dan status aktif pengguna.',
  },
];
export const roleLabels = {
  PEMOHON: 'Pemohon',
  KEUANGAN: 'Keuangan',
  ADMINISTRATOR: 'Administrator',
};
