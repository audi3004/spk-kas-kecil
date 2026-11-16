function createTransactionTypeController(service) {
  return {
    list: async (req, res) => res.json(await service.list(req.validatedQuery)),
    get: async (req, res) =>
      res.json({ data: await service.get(req.params.id) }),
    options: async (req, res) => res.json({ data: await service.options() }),
    levels: async (req, res) => res.json({ data: await service.levels() }),
    create: async (req, res) =>
      res.status(201).json({ data: await service.create(req.body) }),
    update: async (req, res) =>
      res.json({ data: await service.update(req.params.id, req.body) }),
    remove: async (req, res) => {
      await service.remove(req.params.id);
      res.status(204).end();
    },
  };
}
module.exports = { createTransactionTypeController };
