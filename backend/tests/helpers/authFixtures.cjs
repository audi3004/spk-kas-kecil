const { randomUUID, randomBytes } = require('node:crypto');
const bcrypt = require('bcrypt');
const { db, User, Session } = require('../../src/models');
async function createAuthFixtures() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Fixture tes tidak dibuat di production.');
  const password = randomBytes(24).toString('base64url');
  const passwordHash = await bcrypt.hash(password, 4);
  const users = ['PEMOHON', 'KEUANGAN', 'ADMINISTRATOR'].map((roleCode) => ({
    id: randomUUID(),
    username: 'test_' + roleCode.toLowerCase() + '_' + randomUUID().slice(0, 8),
    name: 'Integration Test ' + roleCode,
    email: null,
    passwordHash,
    roleCode,
    active: true,
  }));
  try {
    await db.transaction((transaction) =>
      User.bulkCreate(users, { transaction }),
    );
  } catch (error) {
    await db.close();
    throw error;
  }
  const ids = users.map((user) => user.id);
  return {
    credentials: (role) => ({
      username: users.find((user) => user.roleCode === role).username,
      password,
    }),
    async cleanup() {
      await Session.destroy({ where: { userId: ids } });
      await User.destroy({ where: { id: ids } });
    },
  };
}
module.exports = { createAuthFixtures };
