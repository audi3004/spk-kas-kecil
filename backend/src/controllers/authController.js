function createAuthController(service, env) {
  const options = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/api/v1/auth',
  };
  const send = (res, r) => {
    res.cookie('refresh_token', r.refreshToken, {
      ...options,
      maxAge: env.REFRESH_TTL_DAYS * 86400000,
    });
    res.set('Cache-Control', 'no-store');
    res.json({ data: { accessToken: r.accessToken, user: r.user } });
  };
  return {
    login: async (req, res) => send(res, await service.login(req.body)),
    refresh: async (req, res) =>
      send(res, await service.refresh(req.cookies.refresh_token)),
    logout: async (req, res) => {
      await service.logout(req.cookies.refresh_token);
      res.clearCookie('refresh_token', options);
      res.status(204).end();
    },
    me: (req, res) => res.json({ data: req.auth.user }),
  };
}
module.exports = { createAuthController };
