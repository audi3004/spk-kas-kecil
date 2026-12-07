import { money, date, timestamp } from './requestFormat';
import { RequestHistory } from './RequestHistory';
export function RequestDetails({
  item,
  showHistory = true,
  showRatings = false,
}) {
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
          ...(showRatings
            ? [
                [
                  'Rating dampak (C3)',
                  item.impactSelection
                    ? item.impactSelection.score + '/5'
                    : 'Belum dikategorikan',
                ],
                [
                  'Rating ketiadaan pengganti (C5)',
                  item.substituteSelection
                    ? item.substituteSelection.score + '/5'
                    : 'Belum dikategorikan',
                ],
              ]
            : []),
          ['Dibuat', timestamp(item.createdAt)],
          ['Diajukan', timestamp(item.submittedAt)],
          ['Dampak penundaan', item.impactSelection?.label || item.impact],
          [
            'Kondisi pengganti',
            item.substituteSelection?.label || item.substitute,
          ],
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
