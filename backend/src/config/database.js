const { Sequelize } = require('sequelize');
const e = require('./env');
module.exports = new Sequelize(e.DB_NAME, e.DB_USER, e.DB_PASSWORD, {
  host: e.DB_HOST,
  port: e.DB_PORT,
  dialect: 'mariadb',
  timezone: '+00:00',
  logging: false,
  pool: { max: 5 },
  dialectOptions: {
    connectTimeout: 3000,
    decimalAsNumber: false,
    bigNumberStrings: true,
  },
});
