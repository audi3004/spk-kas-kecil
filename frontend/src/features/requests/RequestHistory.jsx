import { money, timestamp } from './requestFormat';
const labels = {
  UPDATE_REVIEW: 'Fakta pemeriksaan diperbarui',
  CORRECT: 'Perbaikan oleh pemohon',
  SUBMIT: 'Diajukan',
  RESUBMIT: 'Diajukan ulang',
  START_REVIEW: 'Pemeriksaan dimulai',
  RETURN: 'Dikembalikan untuk koreksi',
  VERIFY: 'Dinyatakan valid',
  APPROVE: 'Disetujui',
  REJECT: 'Ditolak',
};
export function RequestHistory({ history = [] }) {
  return (
    <section className="request-history">
      <h3>Riwayat tindakan</h3>
      {history.length ? (
        <ol>
          {history.map((event) => (
            <li key={event.id}>
              <div className="flex flex-wrap justify-between gap-2">
                <strong>{labels[event.action] || event.action}</strong>
                <small className="muted">{timestamp(event.createdAt)}</small>
              </div>
              <p className="muted">
                {event.actorName} ({event.actorRole}){' '}
                {event.snapshot?.performedAs &&
                event.snapshot.performedAs !== 'NONE'
                  ? ' / ' + event.snapshot.performedAs
                  : ''}
              </p>
              {event.note && <p className="request-note">{event.note}</p>}
              {event.snapshot && (
                <details>
                  <summary>Data saat tindakan</summary>
                  <dl className="request-details">
                    {[
                      ['Kebutuhan', event.snapshot.name],
                      ['Nominal', money(event.snapshot.amount)],
                      ['Tanggal kebutuhan', event.snapshot.neededDate],
                      ['Kegiatan', event.snapshot.activity],
                      ...(event.snapshot.impactSelection
                        ? [
                            [
                              'Rating C3',
                              event.snapshot.impactSelection.score + '/5',
                            ],
                          ]
                        : []),
                      ...(event.snapshot.substituteSelection
                        ? [
                            [
                              'Rating C5',
                              event.snapshot.substituteSelection.score + '/5',
                            ],
                          ]
                        : []),
                      [
                        'Dampak penundaan',
                        event.snapshot.impactSelection?.label ||
                          event.snapshot.impact,
                      ],
                      [
                        'Kondisi pengganti',
                        event.snapshot.substituteSelection?.label ||
                          event.snapshot.substitute,
                      ],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="muted">{label}</dt>
                        <dd>{value || '-'}</dd>
                      </div>
                    ))}
                  </dl>
                  {event.snapshot.before &&
                    (event.snapshot.before.impact !== event.snapshot.impact ||
                      event.snapshot.before.substitute !==
                        event.snapshot.substitute ||
                      JSON.stringify(event.snapshot.before.impactSelection) !==
                        JSON.stringify(event.snapshot.impactSelection) ||
                      JSON.stringify(
                        event.snapshot.before.substituteSelection,
                      ) !==
                        JSON.stringify(event.snapshot.substituteSelection)) && (
                      <div className="request-note">
                        <strong>Fakta sebelum perubahan</strong>
                        <p>Dampak: {event.snapshot.before.impact}</p>
                        <p>Pengganti: {event.snapshot.before.substitute}</p>
                        {event.snapshot.before.impactSelection && (
                          <p>
                            Rating C3:{' '}
                            {event.snapshot.before.impactSelection.score}/5
                          </p>
                        )}
                        {event.snapshot.before.substituteSelection && (
                          <p>
                            Rating C5:{' '}
                            {event.snapshot.before.substituteSelection.score}/5
                          </p>
                        )}
                      </div>
                    )}
                </details>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">
          Belum ada riwayat tindakan yang tercatat. Permohonan lama dapat belum
          memiliki riwayat pengajuan awal.
        </p>
      )}
    </section>
  );
}
