const catalog = [
  ['dashboard', 'Dashboard', 'workspace'],
  ['requests', 'Permohonan', 'workspace'],
  ['approvals', 'Approval & Koreksi', 'workspace'],
  ['priorities', 'Prioritas Pengajuan', 'workspace'],
  ['weights', 'Kriteria & Bobot', 'master'],
  ['ratings', 'Aturan Rating Kriteria', 'master'],
  ['conditions', 'Master Dampak & Pengganti', 'master'],
  ['transactionTypes', 'Master Jenis Transaksi', 'master'],
  ['divisions', 'Master Divisi/Bagian', 'master'],
  ['users', 'Pengguna', 'administrator'],
  ['roles', 'Master Hak Akses', 'administrator'],
].map(([key, label, group]) => ({ key, label, group }));
const keys = catalog.map((m) => m.key);
function defaults(code) {
  return {
    menuKeys:
      code === 'ADMINISTRATOR'
        ? keys
        : code === 'KEUANGAN'
          ? ['dashboard', 'requests', 'approvals', 'priorities']
          : code === 'PEMOHON'
            ? ['dashboard', 'requests']
            : [],
    requestScope: ['ADMINISTRATOR', 'KEUANGAN'].includes(code) ? 'ALL' : 'OWN',
    canCreateRequests: ['ADMINISTRATOR', 'PEMOHON'].includes(code),
    approvalStage:
      code === 'ADMINISTRATOR'
        ? 'APPROVER'
        : code === 'KEUANGAN'
          ? 'CHECKER'
          : 'NONE',
    active: true,
  };
}
function access(user) {
  if (user.role === 'ADMINISTRATOR' || user.roleCode === 'ADMINISTRATOR')
    return defaults('ADMINISTRATOR');
  const source = user.Role || user;
  return Array.isArray(source.menuKeys)
    ? source
    : defaults(user.role || user.roleCode);
}
const hasMenu = (user, key) => {
  const a = access(user);
  return a.active !== false && a.menuKeys.includes(key);
};
const canReadAll = (user) =>
  hasMenu(user, 'approvals') ||
  (hasMenu(user, 'requests') && access(user).requestScope === 'ALL');
const canCreate = (user) =>
  hasMenu(user, 'requests') && access(user).canCreateRequests === true;
const canCheck = (user) =>
  hasMenu(user, 'approvals') && access(user).approvalStage === 'CHECKER';
const canApprove = (user) =>
  hasMenu(user, 'approvals') && access(user).approvalStage === 'APPROVER';
module.exports = {
  canCheck,
  canApprove,
  catalog,
  keys,
  defaults,
  access,
  hasMenu,
  canReadAll,
  canCreate,
};
