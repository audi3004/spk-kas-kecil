import { Tag } from 'primereact/tag';
export const requestStatuses = [
  { label: 'Draf', value: 'DRAFT', severity: 'secondary' },
  { label: 'Diajukan', value: 'SUBMITTED', severity: 'info' },
  { label: 'Sedang diperiksa', value: 'UNDER_REVIEW', severity: 'warning' },
  { label: 'Perlu koreksi', value: 'RETURNED', severity: 'warning' },
  { label: 'Valid', value: 'VERIFIED', severity: 'info' },
  { label: 'Disetujui', value: 'APPROVED', severity: 'success' },
  { label: 'Ditolak', value: 'REJECTED', severity: 'danger' },
];
export function RequestStatus({ status }) {
  const item = requestStatuses.find((s) => s.value === status);
  return (
    <Tag
      value={item?.label || status}
      severity={item?.severity || 'secondary'}
    />
  );
}
