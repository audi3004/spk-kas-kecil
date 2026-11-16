// Disetujui pemilik proyek sebagai seed simulasi lokal; bukan kebijakan final perusahaan.
// Rentang C2 mengikuti brief; rating angka dan aturan lain merupakan usulan yang telah disetujui untuk simulasi.
const rule = (
  label,
  score,
  description,
  lowerBound = null,
  upperBound = null,
) => ({
  label,
  score,
  description: '[SIMULASI - belum kebijakan final] ' + description,
  lowerBound,
  upperBound,
});
module.exports = [
  {
    code: 'C2',
    timeBasis: 'NEED_DATE',
    rules: [
      rule(
        'Urgensi tinggi',
        5,
        'Kebutuhan dalam 0-7 hari dari tanggal acuan batch.',
        '0',
        '8',
      ),
      rule(
        'Urgensi sedang',
        3,
        'Kebutuhan dalam 8-14 hari dari tanggal acuan batch.',
        '8',
        '15',
      ),
      rule(
        'Urgensi rendah',
        1,
        'Kebutuhan mulai 15 hari dari tanggal acuan batch.',
        '15',
        null,
      ),
    ],
  },
  {
    code: 'C3',
    timeBasis: null,
    rules: [
      rule('Dampak ringan', 1, 'Penundaan tidak menghambat kegiatan utama.'),
      rule(
        'Dampak sedang',
        3,
        'Penundaan mengurangi kelancaran kegiatan, tetapi kegiatan masih dapat berjalan.',
      ),
      rule(
        'Dampak berat',
        5,
        'Penundaan menghambat atau menghentikan pelaksanaan kegiatan utama.',
      ),
    ],
  },
  {
    code: 'C4',
    timeBasis: null,
    rules: [
      rule(
        'Di bawah Rp100.000',
        1,
        'Nominal mulai Rp0 sampai kurang dari Rp100.000.',
        '0',
        '100000',
      ),
      rule(
        'Rp100.000 sampai kurang dari Rp500.000',
        2,
        'Nominal mulai Rp100.000 sampai kurang dari Rp500.000.',
        '100000',
        '500000',
      ),
      rule(
        'Rp500.000 sampai kurang dari Rp1.000.000',
        3,
        'Nominal mulai Rp500.000 sampai kurang dari Rp1.000.000.',
        '500000',
        '1000000',
      ),
      rule(
        'Rp1.000.000 sampai kurang dari Rp2.000.000',
        4,
        'Nominal mulai Rp1.000.000 sampai kurang dari Rp2.000.000.',
        '1000000',
        '2000000',
      ),
      rule(
        'Mulai Rp2.000.000',
        5,
        'Nominal Rp2.000.000 atau lebih. Arah nominal lebih besar lebih diprioritaskan masih usulan.',
        '2000000',
        null,
      ),
    ],
  },
  {
    code: 'C5',
    timeBasis: null,
    rules: [
      rule(
        'Pengganti layak tersedia',
        1,
        'Tersedia pengganti sementara yang layak untuk memenuhi kebutuhan.',
      ),
      rule(
        'Pengganti tersedia tetapi terbatas',
        3,
        'Pengganti sementara tersedia, tetapi kemampuan atau ketersediaannya terbatas.',
      ),
      rule(
        'Tidak ada pengganti layak',
        5,
        'Tidak tersedia pengganti sementara yang layak.',
      ),
    ],
  },
];
