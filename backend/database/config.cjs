require('dotenv').config({
  path: require('node:path').resolve(__dirname, '../.env'),
  quiet: true,
});
const config = {
  dialect: 'mariadb',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'spk_kas_kecil',
  username: process.env.DB_USER || 'spk_app',
  password: process.env.DB_PASSWORD || '',
  timezone: '+00:00',
  logging: false,
  seederStorage: 'sequelize',
  dialectOptions: {
    connectTimeout: 3000,
    decimalAsNumber: false,
    bigNumberStrings: true,
  },
};
module.exports = { development: config, test: config, production: config };
