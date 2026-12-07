module.exports = (service) => ({
  list: async (req, res) => res.json({ data: await service.list() }),
  catalog: (req, res) => res.json({ data: service.catalog() }),
  create: async (req, res) =>
    res
      .status(201)
      .json({ data: await service.create(req.body, req.auth.user.id) }),
  update: async (req, res) =>
    res.json({
      data: await service.update(req.params.code, req.body, req.auth.user.id),
    }),
  remove: async (req, res) => {
    await service.remove(req.params.code, req.body, req.auth.user.id);
    res.status(204).end();
  },
});
