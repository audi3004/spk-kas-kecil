'use strict';
module.exports = {
  async up() {
    console.log(
      'Seeder akun demo telah dihentikan. Gunakan npm run seed:superadmin.',
    );
  },
  async down() {
    throw new Error('Akun historis tidak dihapus otomatis.');
  },
};
