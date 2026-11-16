function createRatingCriterionController(service) {
  return {
    list: async (req, res) => res.json({ data: await service.list() }),
    get: async (req, res) =>
      res.json({ data: await service.get(req.params.code) }),
    replace: async (req, res) =>
      res.json({
        data: await service.replace(
          req.params.code,
          req.body,
          req.auth.user.id,
        ),
      }),
  };
}
module.exports = { createRatingCriterionController };
