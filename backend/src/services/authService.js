const { access } = require('../config/permissions');
const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { AppError } = require('../utils/errors');
const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');
const profile = (u) => ({
  id: u.id,
  name: u.name,
  username: u.username,
  email: u.email,
  role: u.roleCode,
  roleName: u.Role?.name || u.roleCode,
  menuKeys: access(u).menuKeys,
  requestScope: access(u).requestScope,
  canCreateRequests: access(u).canCreateRequests,
  approvalStage: access(u).approvalStage,
});
function createAuthService(repo, env) {
  const fail = () =>
    new AppError(
      401,
      'UNAUTHENTICATED',
      'Sesi tidak valid atau telah berakhir.',
    );
  const sign = (type, user, sessionId) =>
    jwt.sign(
      { sid: sessionId, type },
      type === 'access' ? env.JWT_ACCESS_SECRET : env.JWT_REFRESH_SECRET,
      {
        algorithm: 'HS256',
        subject: user.id,
        jwtid: crypto.randomUUID(),
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        expiresIn:
          type === 'access'
            ? env.ACCESS_TTL_SECONDS
            : env.REFRESH_TTL_DAYS * 86400,
      },
    );
  const verify = (token, type) => {
    try {
      const p = jwt.verify(
        token,
        type === 'access' ? env.JWT_ACCESS_SECRET : env.JWT_REFRESH_SECRET,
        {
          algorithms: ['HS256'],
          issuer: env.JWT_ISSUER,
          audience: env.JWT_AUDIENCE,
        },
      );
      if (p.type !== type || !p.sid || !p.sub) throw fail();
      return p;
    } catch {
      throw fail();
    }
  };
  const tokens = (u, id) => ({
    accessToken: sign('access', u, id),
    refreshToken: sign('refresh', u, id),
    user: profile(u),
  });
  return {
    async login({ username, password }) {
      const u = await repo.findByUsername(username);
      const valid = await bcrypt.compare(
        password,
        u?.passwordHash ||
          '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5eslGugZzJvSOpGCPKv0kZJ2hGVn7eW',
      );
      if (!u || !valid || !u.active || u.Role?.active === false)
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'Username atau kata sandi tidak sesuai.',
        );
      const id = crypto.randomUUID();
      const result = tokens(u, id);
      const created = await repo.createSession(
        {
          id,
          userId: u.id,
          tokenHash: hash(result.refreshToken),
          expiresAt: new Date(Date.now() + env.REFRESH_TTL_DAYS * 86400000),
        },
        u,
      );
      if (created === false)
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'Akun berubah saat login. Silakan masuk kembali.',
        );
      return result;
    },
    async refresh(token) {
      const p = verify(token, 'refresh');
      const result = await repo.rotate(p.sid, async (s, update, findUser) => {
        if (
          !s ||
          s.revokedAt ||
          new Date(s.expiresAt) <= new Date() ||
          s.userId !== p.sub
        )
          return null;
        if (s.tokenHash !== hash(token)) {
          await update({ revokedAt: new Date() });
          return null;
        }
        const u = await (findUser ? findUser(p.sub) : repo.findUser(p.sub));
        if (!u?.active || u.Role?.active === false) {
          await update({ revokedAt: new Date() });
          return null;
        }
        const next = tokens(u, s.id);
        await update({ tokenHash: hash(next.refreshToken) });
        return next;
      });
      if (!result) throw fail();
      return result;
    },
    async authenticate(token) {
      const p = verify(token, 'access');
      const [s, u] = await Promise.all([
        repo.findSession(p.sid),
        repo.findUser(p.sub),
      ]);
      if (
        !s ||
        s.revokedAt ||
        new Date(s.expiresAt) <= new Date() ||
        s.userId !== p.sub ||
        !u?.active ||
        u.Role?.active === false
      )
        throw fail();
      return { user: profile(u), sessionId: s.id };
    },
    async logout(token) {
      if (!token) return;
      let p;
      try {
        p = verify(token, 'refresh');
      } catch {
        return;
      }
      const s = await repo.findSession(p.sid);
      if (s?.userId === p.sub) await repo.revoke(s.id);
    },
  };
}
module.exports = { createAuthService };
