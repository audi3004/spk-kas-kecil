module.exports = (service) => async (req, res) =>
  res.json({ data: await service.get(req.auth.user) });
