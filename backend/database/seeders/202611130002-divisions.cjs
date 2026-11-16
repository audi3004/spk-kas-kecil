'use strict';
const { randomUUID } = require('node:crypto');
const divisions = [
  ['FIN', 'Keuangan', 'Pengelolaan keuangan dan anggaran perusahaan.'],
  ['ACC', 'Akuntansi', 'Pencatatan transaksi dan penyusunan laporan keuangan.'],
  [
    'HR',
    'Sumber Daya Manusia',
    'Pengelolaan karyawan dan administrasi kepegawaian.',
  ],
  ['GA', 'Umum', 'Pengelolaan fasilitas dan kebutuhan umum perusahaan.'],
  ['OPS', 'Operasional', 'Pelaksanaan kegiatan operasional perusahaan.'],
  [
    'SALES',
    'Penjualan',
    'Pengelolaan penjualan dan hubungan dengan pelanggan.',
  ],
  ['MKT', 'Pemasaran', 'Kegiatan promosi dan pengembangan pemasaran.'],
  [
    'IT',
    'Teknologi Informasi',
    'Pengelolaan sistem, perangkat dan layanan teknologi informasi.',
  ],
  [
    'PROC',
    'Pengadaan',
    'Pengadaan barang dan jasa untuk kebutuhan perusahaan.',
  ],
  [
    'LOG',
    'Gudang dan Logistik',
    'Pengelolaan persediaan, penyimpanan dan distribusi barang.',
  ],
  ['LEGAL', 'Legal', 'Pengelolaan dokumen hukum dan kepatuhan perusahaan.'],
  [
    'CS',
    'Layanan Pelanggan',
    'Penanganan pertanyaan, kebutuhan dan keluhan pelanggan.',
  ],
];
module.exports = {
  async up(q) {
    if (process.env.NODE_ENV === 'production')
      throw new Error(
        'Seeder contoh divisi/bagian hanya untuk lingkungan lokal/nonproduksi.',
      );
    await q.sequelize.transaction(async (transaction) => {
      for (const [code, name, description] of divisions) {
        const [existing] = await q.sequelize.query(
          'SELECT id FROM divisions WHERE code = :code OR name = :name LIMIT 1',
          { replacements: { code, name }, transaction },
        );
        if (existing.length) continue;
        const now = new Date();
        await q.bulkInsert(
          'divisions',
          [
            {
              id: randomUUID(),
              code,
              name,
              description,
              created_at: now,
              updated_at: now,
            },
          ],
          { transaction },
        );
      }
    });
  },
  async down() {
    throw new Error(
      'Data divisi/bagian tidak dihapus otomatis karena mungkin telah diedit atau digunakan. Tinjau dan hapus melalui menu master jika diperlukan.',
    );
  },
};
