function createUserController(service) {
  return {
    list: async (req, res) => res.json(await service.list(req.validatedQuery)),
    options: async (req, res) => res.json({ data: await service.options() }),
    get: async (req, res) =>
      res.json({ data: await service.get(req.params.id) }),
    create: async (req, res) =>
      res
        .status(201)
        .json({ data: await service.create(req.body, req.auth.user.id) }),
    update: async (req, res) => {
      const result = await service.update(
        req.params.id,
        req.body,
        req.auth.user.id,
      );
      res.json({
        data: result.user,
        meta: { sessionsRevoked: result.sessionsRevoked },
      });
    },
    resetPassword: async (req, res) => {
      const result = await service.resetPassword(
        req.params.id,
        req.body,
        req.auth.user.id,
      );
      res.json({
        data: result.user,
        meta: { sessionsRevoked: result.sessionsRevoked },
      });
    },
  };
}
module.exports = { createUserController };
