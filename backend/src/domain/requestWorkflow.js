const { AppError } = require('../utils/errors');
const statuses = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'RETURNED',
  'VERIFIED',
  'APPROVED',
  'REJECTED',
];
const transitions = {
  START_REVIEW: { SUBMITTED: 'UNDER_REVIEW' },
  UPDATE_REVIEW: { UNDER_REVIEW: 'UNDER_REVIEW', VERIFIED: 'UNDER_REVIEW' },
  RETURN: { UNDER_REVIEW: 'RETURNED', VERIFIED: 'RETURNED' },
  VERIFY: { UNDER_REVIEW: 'VERIFIED' },
  APPROVE: { VERIFIED: 'APPROVED' },
  REJECT: { UNDER_REVIEW: 'REJECTED', VERIFIED: 'REJECTED' },
};
function reviewTransition(status, action, factsChanged) {
  const next = transitions[action]?.[status];
  if (!next)
    throw new AppError(
      409,
      'INVALID_TRANSITION',
      'Tindakan tidak sesuai status permohonan. Muat ulang data.',
    );
  if (action === 'APPROVE' && factsChanged)
    throw new AppError(
      409,
      'REVERIFY_REQUIRED',
      'Simpan perubahan fakta dan verifikasi kembali sebelum menyetujui.',
    );
  if (action === 'UPDATE_REVIEW' && !factsChanged)
    throw new AppError(
      422,
      'NO_CHANGES',
      'Belum ada perubahan dampak atau kondisi pengganti.',
    );
  return next;
}
module.exports = { statuses, reviewTransition };
