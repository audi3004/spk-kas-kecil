import { money, date, timestamp } from './requestFormat';
import { RequestHistory } from './RequestHistory';
export function RequestDetails({ item, showHistory = true }) {
  return (
    <>
      <dl className="request-details">
        {[
          ['Pemohon', item.applicant?.name],
          ['Divisi / bagian', item.division?.name],
          ['Jenis transaksi', item.transactionType?.name],
          ['Kegiatan', item.activity],
          ['Nominal', money(item.amount)],
          ['Tanggal dibutuhkan', date(item.neededDate)],
          ['Dibuat', timestamp(item.createdAt)],
          ['Diajukan', timestamp(item.submittedAt)],
          ['Dampak penundaan dan alasan', item.impact],
          ['Kondisi pengganti dan alasan', item.substitute],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="muted">{label}</dt>
            <dd>{value || '-'}</dd>
          </div>
        ))}
      </dl>
      <small className="muted">ID: {item.id}</small>
      {showHistory && <RequestHistory history={item.history} />}
    </>
  );
}
