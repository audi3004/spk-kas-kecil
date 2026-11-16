function createRequestController(service) {
  return {
    options: async (req, res) => res.json({ data: await service.options() }),
    list: async (req, res) =>
      res.json(await service.list(req.validatedQuery, req.auth.user)),
    get: async (req, res) =>
      res.json({ data: await service.get(req.params.id, req.auth.user) }),
    create: async (req, res) =>
      res
        .status(201)
        .json({ data: await service.create(req.body, req.auth.user) }),
    update: async (req, res) =>
      res.json({
        data: await service.update(req.params.id, req.body, req.auth.user),
      }),
    submit: async (req, res) =>
      res.json({
        data: await service.submit(req.params.id, req.body, req.auth.user),
      }),
    review: async (req, res) =>
      res.json({
        data: await service.review(req.params.id, req.body, req.auth.user),
      }),
    remove: async (req, res) => {
      await service.remove(req.params.id, req.body, req.auth.user);
      res.status(204).end();
    },
  };
}
module.exports = { createRequestController };
