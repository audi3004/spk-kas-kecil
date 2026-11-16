'use strict';
const { randomUUID } = require('node:crypto');
const divisions = require('../data/divisions.cjs');
const legacyDivisions = [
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
        'Seeder divisi/bagian hanya untuk development atau test.',
      );
    await q.sequelize.transaction(async (transaction) => {
      // Hanya bersihkan contoh awal yang identitas/isian/timestamp-nya masih asli.
      // Row lock menjaga pemeriksaan dan penghapusan tetap satu transaksi.
      for (const [code, name, description] of legacyDivisions) {
        const [rows] = await q.sequelize.query(
          'SELECT id, code, name, description, created_at, updated_at FROM divisions WHERE code = :code FOR UPDATE',
          { replacements: { code }, transaction },
        );
        for (const row of rows) {
          const untouched =
            row.code === code &&
            row.name === name &&
            row.description === description &&
            new Date(row.created_at).getTime() ===
              new Date(row.updated_at).getTime();
          if (untouched)
            await q.bulkDelete('divisions', { id: row.id }, { transaction });
        }
      }
      for (const [code, name] of divisions) {
        const [rows] = await q.sequelize.query(
          'SELECT id FROM divisions WHERE code = :code OR name = :name LIMIT 1',
          { replacements: { code, name }, transaction },
        );
        if (rows.length) continue;
        const now = new Date();
        await q.bulkInsert(
          'divisions',
          [
            {
              id: randomUUID(),
              code,
              name,
              description: null,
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
      'Bagian asli tidak dihapus otomatis. Gunakan menu master untuk penyesuaian.',
    );
  },
};
