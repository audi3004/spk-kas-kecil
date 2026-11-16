const { AppError } = require('../utils/errors');
function createRatingCriterionService(repo) {
  return {
    list: () => repo.list(),
    async get(code) {
      const row = await repo.get(code);
      if (!row)
        throw new AppError(
          404,
          'CRITERION_NOT_FOUND',
          'Kriteria tidak ditemukan.',
        );
      return row;
    },
    replace: (code, data, userId) => repo.replace(code, data, userId),
  };
}
module.exports = { createRatingCriterionService };
