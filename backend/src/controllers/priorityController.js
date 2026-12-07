module.exports = (service) => ({
  options: async (req, res) =>
    res.json({ data: await service.options(req.auth.user) }),
  list: async (req, res) =>
    res.json(await service.list(req.validatedQuery, req.auth.user)),
  get: async (req, res) =>
    res.json({ data: await service.get(req.params.id, req.auth.user) }),
  create: async (req, res) =>
    res
      .status(201)
      .json({ data: await service.create(req.body, req.auth.user) }),
});
