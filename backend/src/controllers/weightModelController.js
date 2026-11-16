function createWeightModelController(service) {
  return {
    list: async (req, res) => res.json(await service.list(req.validatedQuery)),
    get: async (req, res) =>
      res.json({ data: await service.get(req.params.id) }),
    active: async (req, res) => res.json({ data: await service.active() }),
    remove: async (req, res) => {
      await service.remove(req.params.id, req.body.revision);
      res.status(204).end();
    },
    options: (req, res) => res.json({ data: service.options() }),
    create: async (req, res) =>
      res
        .status(201)
        .json({ data: await service.create(req.body, req.auth.user.id) }),
    save: async (req, res) =>
      res.json({
        data: await service.save(req.params.id, req.body, req.auth.user.id),
      }),
    clone: async (req, res) =>
      res.status(201).json({
        data: await service.clone(req.params.id, req.body, req.auth.user.id),
      }),
    calculate: async (req, res) =>
      res.json({
        data: await service.calculate(
          req.params.id,
          req.body.revision,
          req.auth.user.id,
        ),
      }),
    activate: async (req, res) =>
      res.json({
        data: await service.activate(
          req.params.id,
          req.body.revision,
          req.auth.user.id,
        ),
      }),
    deactivate: async (req, res) =>
      res.json({
        data: await service.deactivate(
          req.params.id,
          req.body.revision,
          req.auth.user.id,
        ),
      }),
  };
}
module.exports = { createWeightModelController };
