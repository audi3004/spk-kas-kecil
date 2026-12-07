const definitions = [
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
    roles: ['PEMOHON', 'KEUANGAN', 'ADMINISTRATOR'],
    description:
      'Daftar permohonan, status, riwayat, dan tindak lanjut sesuai hak akses.',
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
    path: '/master/kondisi-penilaian',
    label: 'Master Dampak & Pengganti',
    icon: 'pi pi-list-check',
    roles: ['ADMINISTRATOR'],
    description:
      'Pilihan dampak dan kondisi pengganti, keterangan, rating 1-5 dan status aktif.',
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
    label: 'Pengguna',
    icon: 'pi pi-users',
    roles: ['ADMINISTRATOR'],
    description: 'Pengelolaan akun, role, dan status aktif pengguna.',
  },
];
const routeKeys = {
  '/dashboard': 'dashboard',
  '/pengajuan-saya': 'requests',
  '/approval-koreksi': 'approvals',
  '/prioritas-pengajuan': 'priorities',
  '/kriteria-bobot': 'weights',
  '/pengaturan/rating-kriteria': 'ratings',
  '/master/kondisi-penilaian': 'conditions',
  '/master/jenis-transaksi': 'transactionTypes',
  '/master/divisi-bagian': 'divisions',
  '/master/pengguna': 'users',
};
export const menus = [
  ...definitions.map((m) => ({
    ...m,
    key: routeKeys[m.path],
    group:
      m.path === '/master/pengguna'
        ? 'administrator'
        : m.path.startsWith('/master/') ||
            ['/kriteria-bobot', '/pengaturan/rating-kriteria'].includes(m.path)
          ? 'master'
          : null,
  })),
  {
    key: 'roles',
    group: 'administrator',
    path: '/administrator/hak-akses',
    label: 'Master Hak Akses',
    icon: 'pi pi-shield',
    roles: ['ADMINISTRATOR'],
    description:
      'Kelola hak akses, menu yang diizinkan dan cakupan permohonan.',
  },
];
export const menuGroups = [
  { key: 'master', label: 'Master Data', icon: 'pi pi-database' },
  { key: 'administrator', label: 'Administrator', icon: 'pi pi-cog' },
];
export const canAccess = (user, menu) =>
  Array.isArray(user?.menuKeys) && user.menuKeys.includes(menu.key);
export const roleName = (user) =>
  user?.roleName || roleLabels[user?.role] || user?.role || '';
export const roleLabels = {
  PEMOHON: 'Pemohon',
  KEUANGAN: 'Keuangan',
  ADMINISTRATOR: 'Administrator',
};

export const firstMenuPath = (user) =>
  !user
    ? '/login'
    : menus.find((menu) => canAccess(user, menu))?.path || '/akses-ditolak';
