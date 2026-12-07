import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from 'primereact/button';
import { Message } from 'primereact/message';
import { Tag } from 'primereact/tag';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Dialog } from 'primereact/dialog';
import { Toast } from 'primereact/toast';
import { Skeleton } from 'primereact/skeleton';
import { useAuth } from '../../contexts/AuthContext';
import { menus, canAccess, roleName } from '../../app/menu';
import { api, errorMessage } from '../../services/api';
import { money, date, timestamp } from '../requests/requestFormat';
import { RequestDetails } from '../requests/RequestDetails';
import { RequestStatus } from '../requests/RequestStatus';
const number = (v) => Number(v || 0).toLocaleString('id-ID');
const labels = {
  CHECKER: 'Antrean pemeriksaan Anda',
  APPROVER: 'Menunggu keputusan Anda',
  APPLICANT: 'Permohonan yang perlu ditindaklanjuti',
  READ_ONLY: 'Pemantauan permohonan',
};
const hints = {
  CHECKER:
    'Pengajuan baru dan yang sedang diperiksa. Urut dari pengajuan terakhir paling lama.',
  APPROVER:
    'Permohonan berstatus valid. Tinjau riwayat Checker sebelum mengambil keputusan.',
  APPLICANT: 'Permohonan yang dikembalikan dan draf yang belum diajukan.',
  READ_ONLY: 'Hak akses Anda hanya membaca data pada lingkup yang diizinkan.',
};
function Metric({ label, value, detail, icon, tone = '' }) {
  return (
    <article className={'dashboard-metric ' + tone}>
      <div className="dashboard-metric-heading">
        <span>{label}</span>
        <i className={'pi ' + icon} aria-hidden="true" />
      </div>
      <strong>{number(value)}</strong>
      <small className="muted">{detail}</small>
    </article>
  );
}
export function Dashboard() {
  const { user } = useAuth(),
    toast = useRef(null);
  const [data, setData] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0),
    [detail, setDetail] = useState(null),
    [opening, setOpening] = useState(null);
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError('');
    api
      .get('/dashboard', { signal: c.signal })
      .then((response) => {
        if (!c.signal.aborted) setData(response.data.data);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(errorMessage(e));
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [reload]);
  const requests = data?.requests,
    readiness = data?.readiness || {},
    allowed = menus.filter((m) => canAccess(user, m));
  const can = (key) => allowed.some((m) => m.key === key);
  const status = (code) =>
    requests?.statuses.find((s) => s.status === code) || {
      count: 0,
      amount: '0.00',
    };
  const href = (row, process = false) => {
    const path =
      process && can('approvals')
        ? '/approval-koreksi'
        : can('requests')
          ? '/pengajuan-saya'
          : '/approval-koreksi';
    return path + '?status=' + row.status + '&detail=' + row.id;
  };
  async function open(row) {
    setOpening(row.id);
    try {
      const response = await api.get('/requests/' + row.id);
      setDetail(response.data.data);
    } catch (e) {
      toast.current.show({
        severity: 'error',
        summary: 'Detail gagal dimuat',
        detail: errorMessage(e),
      });
    } finally {
      setOpening(null);
    }
  }
  const taskLink =
    requests?.taskKind === 'APPROVER'
      ? '/approval-koreksi?status=VERIFIED'
      : requests?.taskKind === 'CHECKER'
        ? '/approval-koreksi?status=all'
        : '/pengajuan-saya?status=all';
  const maxMonthly = Math.max(
    1,
    ...(requests?.monthly || []).map((m) => m.count),
  );
  const monthsLabel = (month) =>
    new Intl.DateTimeFormat('id-ID', {
      month: 'short',
      year: '2-digit',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(month + '-01T00:00:00+07:00'));
  return (
    <>
      <Toast ref={toast} />
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">RINGKASAN PENGAMBILAN KEPUTUSAN</span>
          <h1>Dashboard</h1>
          <p className="muted">
            Halo, {user.name}. {roleName(user)}
            {requests
              ? ' / ' +
                (requests.scope === 'ALL'
                  ? 'Seluruh pemohon'
                  : 'Permohonan Anda')
              : ''}
          </p>
        </div>
        <Button
          label="Perbarui data"
          icon="pi pi-refresh"
          outlined
          loading={loading}
          onClick={() => setReload((n) => n + 1)}
        />
      </div>
      {error && (
        <div className="mb-4" role="alert">
          <Message
            severity="error"
            text={
              error +
              (data
                ? ' Ringkasan di bawah masih memakai pembaruan sebelumnya.'
                : '')
            }
          />
        </div>
      )}
      {data && (
        <div className="dashboard-context">
          <span>
            <i className="pi pi-clock" /> Diperbarui{' '}
            {timestamp(data.generatedAt)}
          </span>
          <Tag value="Data simulasi" severity="info" />
          <span>Seluruh periode; tren berdasarkan tanggal dibuat.</span>
        </div>
      )}
      {loading && !data && (
        <div
          className="dashboard-metrics"
          role="status"
          aria-label="Memuat ringkasan"
        >
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} height="8rem" />
          ))}
        </div>
      )}
      {requests && (
        <>
          <section
            className="dashboard-metrics"
            aria-label="Ringkasan permohonan"
          >
            <Metric
              label="Permohonan diajukan"
              value={requests.submitted.count}
              detail={
                money(requests.submitted.amount) + ' / tidak termasuk draf'
              }
              icon="pi-file"
            />
            <Metric
              label="Masih diproses"
              value={requests.pending.count}
              detail={money(requests.pending.amount)}
              icon="pi-hourglass"
              tone="dashboard-metric-info"
            />
            <Metric
              label="Menunggu Checker"
              value={status('SUBMITTED').count + status('UNDER_REVIEW').count}
              detail={
                number(status('SUBMITTED').count) +
                ' baru, ' +
                number(status('UNDER_REVIEW').count) +
                ' sedang diperiksa'
              }
              icon="pi-search"
            />
            <Metric
              label="Menunggu Approver"
              value={status('VERIFIED').count}
              detail={money(status('VERIFIED').amount) + ' / sudah valid'}
              icon="pi-check-square"
            />
            <Metric
              label="Disetujui"
              value={status('APPROVED').count}
              detail={money(status('APPROVED').amount) + ' / bukan pencairan'}
              icon="pi-check-circle"
              tone="dashboard-metric-success"
            />
            <Metric
              label="Perlu koreksi"
              value={status('RETURNED').count}
              detail={money(status('RETURNED').amount) + ' / menunggu pemohon'}
              icon="pi-undo"
              tone="dashboard-metric-warning"
            />
          </section>
          <div className="dashboard-alerts">
            <div
              className={
                'dashboard-alert ' +
                (requests.deadlines.overdue ? 'is-warning' : '')
              }
            >
              <i className="pi pi-calendar-times" />
              <div>
                <strong>
                  {number(requests.deadlines.overdue)} melewati tanggal
                  kebutuhan
                </strong>
                <p>
                  Masih diproses, tanggal dibutuhkan sebelum{' '}
                  {date(data.businessDate)}.
                </p>
              </div>
            </div>
            <div className="dashboard-alert">
              <i className="pi pi-calendar" />
              <div>
                <strong>
                  {number(requests.deadlines.dueSoon)} dibutuhkan dalam 0-7 hari
                </strong>
                <p>
                  Termasuk hari ini. Tinjau kebutuhan dan kesiapan data sebelum
                  keputusan.
                </p>
              </div>
            </div>
          </div>
          <section className="dashboard-panel">
            <div className="dashboard-panel-heading">
              <div>
                <h2>{labels[requests.taskKind]}</h2>
                <p className="muted">{hints[requests.taskKind]}</p>
              </div>
              {requests.taskKind !== 'READ_ONLY' && (
                <Link className="dashboard-link" to={taskLink}>
                  Lihat antrean ({number(requests.taskCount)}){' '}
                  <i className="pi pi-arrow-right" />
                </Link>
              )}
            </div>
            {requests.taskKind === 'READ_ONLY' ? (
              <p className="muted">
                Gunakan daftar permohonan dan informasi tanggal kebutuhan untuk
                pemantauan.
              </p>
            ) : (
              <DataTable
                value={requests.tasks}
                dataKey="id"
                scrollable
                tableStyle={{ minWidth: '50rem' }}
                emptyMessage="Tidak ada permohonan yang perlu Anda tindak lanjuti."
              >
                <Column
                  header="Kebutuhan"
                  body={(r) => (
                    <div>
                      <strong>{r.name}</strong>
                      <div className="muted">
                        {r.divisionName}
                        {requests.scope === 'ALL'
                          ? ' / ' + r.applicantName
                          : ''}
                      </div>
                    </div>
                  )}
                />
                <Column header="Nominal" body={(r) => money(r.amount)} />
                <Column
                  header="Tanggal kebutuhan"
                  body={(r) => date(r.neededDate)}
                />
                <Column
                  header="Status"
                  body={(r) => <RequestStatus status={r.status} />}
                />
                <Column
                  header="Lama menunggu"
                  body={(r) =>
                    number(Math.max(0, Number(r.waitingDays))) + ' hari'
                  }
                />
                <Column
                  header="Tindakan"
                  body={(r) => (
                    <Link className="dashboard-link" to={href(r, true)}>
                      Buka <i className="pi pi-arrow-right" />
                    </Link>
                  )}
                />
              </DataTable>
            )}
          </section>
          <section className="dashboard-panel">
            <div className="dashboard-panel-heading">
              <div>
                <h2>Kebutuhan yang perlu perhatian</h2>
                <p className="muted">
                  Maksimal 8 permohonan aktif yang lewat tanggal atau dibutuhkan
                  dalam 7 hari, urut tanggal kebutuhan terdekat. Ini bukan
                  peringkat Fuzzy AHP.
                </p>
              </div>
              <Tag
                value={
                  number(
                    requests.deadlines.overdue + requests.deadlines.dueSoon,
                  ) + ' permohonan'
                }
                severity={requests.deadlines.overdue ? 'warning' : 'info'}
              />
            </div>
            <DataTable
              value={requests.due}
              dataKey="id"
              scrollable
              tableStyle={{ minWidth: '56rem' }}
              emptyMessage="Tidak ada kebutuhan aktif yang melewati tanggal atau jatuh dalam 7 hari."
            >
              <Column
                header="Kebutuhan"
                body={(r) => (
                  <div>
                    <strong>{r.name}</strong>
                    <div className="muted">
                      {r.divisionName}
                      {requests.scope === 'ALL' ? ' / ' + r.applicantName : ''}
                    </div>
                  </div>
                )}
              />
              <Column header="Nominal" body={(r) => money(r.amount)} />
              <Column
                header="Tanggal dibutuhkan"
                body={(r) => date(r.neededDate)}
              />
              <Column
                header="Jarak kebutuhan"
                body={(r) => (
                  <Tag
                    value={
                      r.daysUntilNeed < 0
                        ? 'Lewat ' + number(-r.daysUntilNeed) + ' hari'
                        : Number(r.daysUntilNeed) === 0
                          ? 'Hari ini'
                          : number(r.daysUntilNeed) + ' hari lagi'
                    }
                    severity={r.daysUntilNeed < 0 ? 'danger' : 'warning'}
                  />
                )}
              />
              <Column
                header="Status"
                body={(r) => <RequestStatus status={r.status} />}
              />
              <Column
                header="Detail"
                body={(r) => (
                  <Button
                    icon="pi pi-eye"
                    text
                    rounded
                    aria-label={'Detail ' + r.name}
                    onClick={() => open(r)}
                    loading={opening === r.id}
                    disabled={!!opening}
                  />
                )}
              />
            </DataTable>
          </section>
          <div className="dashboard-two-columns">
            <section className="dashboard-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <h2>Distribusi status</h2>
                  <p className="muted">
                    {number(requests.total.count)} permohonan termasuk draf,
                    seluruh periode.
                  </p>
                </div>
              </div>
              <div className="dashboard-status-list">
                {requests.statuses.map((s) => (
                  <div key={s.status}>
                    <div className="flex items-center justify-between gap-3">
                      <RequestStatus status={s.status} />
                      <strong>
                        {number(s.count)}{' '}
                        <small className="muted">
                          (
                          {requests.total.count
                            ? Math.round((s.count / requests.total.count) * 100)
                            : 0}
                          %)
                        </small>
                      </strong>
                    </div>
                    <div className="dashboard-status-track" aria-hidden="true">
                      <span
                        style={{
                          width:
                            (requests.total.count
                              ? (s.count / requests.total.count) * 100
                              : 0) + '%',
                        }}
                      />
                    </div>
                    <small className="muted">{money(s.amount)}</small>
                  </div>
                ))}
              </div>
            </section>
            <section className="dashboard-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <h2>Tren pengajuan 6 bulan</h2>
                  <p className="muted">
                    Jumlah dan nominal berdasarkan bulan dibuat (WIB), termasuk
                    draf.
                  </p>
                </div>
              </div>
              <div
                className="dashboard-trend"
                role="img"
                aria-label={
                  'Tren jumlah permohonan: ' +
                  requests.monthly
                    .map((m) => monthsLabel(m.month) + ' ' + m.count)
                    .join(', ')
                }
              >
                {requests.monthly.map((m) => (
                  <div className="dashboard-trend-column" key={m.month}>
                    <strong>{number(m.count)}</strong>
                    <div className="dashboard-trend-track">
                      <span
                        style={{ height: (m.count / maxMonthly) * 100 + '%' }}
                      />
                    </div>
                    <small>{monthsLabel(m.month)}</small>
                  </div>
                ))}
              </div>
              <div className="dashboard-month-list">
                {requests.monthly.map((m) => (
                  <div key={m.month}>
                    <span>{monthsLabel(m.month)}</span>
                    <strong>{money(m.amount)}</strong>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <section className="dashboard-panel">
            <div className="dashboard-panel-heading">
              <div>
                <h2>
                  {requests.scope === 'ALL'
                    ? 'Ringkasan per bagian'
                    : 'Bagian pada permohonan Anda'}
                </h2>
                <p className="muted">
                  Maksimal 5 bagian, urut jumlah permohonan yang masih diproses;
                  tanpa draf.
                </p>
              </div>
            </div>
            <DataTable
              value={requests.divisions}
              dataKey="id"
              scrollable
              tableStyle={{ minWidth: '40rem' }}
              emptyMessage="Belum ada permohonan yang diajukan."
            >
              <Column field="name" header="Bagian" />
              <Column header="Total diajukan" body={(r) => number(r.count)} />
              <Column header="Nominal diajukan" body={(r) => money(r.amount)} />
              <Column
                header="Masih diproses"
                body={(r) => number(r.pendingCount)}
              />
              <Column
                header="Nominal diproses"
                body={(r) => money(r.pendingAmount)}
              />
            </DataTable>
          </section>
        </>
      )}
      {data && !requests && (
        <Message
          severity="info"
          text="Hak akses Anda tidak mencakup data permohonan. Ringkasan hanya menampilkan modul yang diizinkan."
        />
      )}
      {Object.keys(readiness).length > 0 && (
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h2>Kesiapan pengelolaan dan penilaian</h2>
              <p className="muted">
                Konfigurasi yang dapat Anda kelola. Status model aktif tidak
                otomatis menghasilkan peringkat pengajuan.
              </p>
            </div>
          </div>
          <div className="dashboard-readiness">
            {Object.hasOwn(readiness, 'model') && (
              <div className="dashboard-readiness-card">
                <i className="pi pi-sliders-h" />
                <h3>Model Fuzzy AHP</h3>
                <Tag
                  value={
                    readiness.model
                      ? 'Model aktif tersedia'
                      : 'Belum ada model aktif'
                  }
                  severity={readiness.model ? 'success' : 'warning'}
                />
                <p>
                  {readiness.model
                    ? readiness.model.name +
                      ' / versi ' +
                      readiness.model.version
                    : 'Periksa konsistensi dan aktifkan model yang telah disepakati.'}
                </p>
                <Link className="dashboard-link" to="/kriteria-bobot">
                  Kelola model <i className="pi pi-arrow-right" />
                </Link>
              </div>
            )}
            {readiness.criteria && (
              <div className="dashboard-readiness-card">
                <i className="pi pi-list-check" />
                <h3>Aturan rating</h3>
                {readiness.criteria.map((c) => (
                  <div className="flex justify-between gap-3 mt-3" key={c.code}>
                    <span>
                      {c.code} / {c.name}
                    </span>
                    <Tag
                      value={number(c.activeCount) + ' aktif'}
                      severity={Number(c.activeCount) ? 'success' : 'warning'}
                    />
                  </div>
                ))}
                <p>
                  <Link
                    className="dashboard-link"
                    to={
                      can('ratings')
                        ? '/pengaturan/rating-kriteria'
                        : '/master/kondisi-penilaian'
                    }
                  >
                    Periksa aturan <i className="pi pi-arrow-right" />
                  </Link>
                </p>
              </div>
            )}
            {readiness.users && (
              <div className="dashboard-readiness-card">
                <i className="pi pi-users" />
                <h3>Pengguna aktif</h3>
                <strong className="dashboard-admin-count">
                  {number(readiness.users.activeCount)}
                </strong>
                <p>
                  dari {number(readiness.users.total)} akun; termasuk status hak
                  akses.
                </p>
                <Link className="dashboard-link" to="/master/pengguna">
                  Kelola pengguna <i className="pi pi-arrow-right" />
                </Link>
              </div>
            )}
            {readiness.roles && (
              <div className="dashboard-readiness-card">
                <i className="pi pi-shield" />
                <h3>Hak akses aktif</h3>
                <strong className="dashboard-admin-count">
                  {number(readiness.roles.activeCount)}
                </strong>
                <p>dari {number(readiness.roles.total)} hak akses.</p>
                <Link className="dashboard-link" to="/administrator/hak-akses">
                  Kelola hak akses <i className="pi pi-arrow-right" />
                </Link>
              </div>
            )}
          </div>
        </section>
      )}
      <section className="dashboard-panel">
        <div className="dashboard-panel-heading">
          <div>
            <h2>Akses cepat</h2>
            <p className="muted">Lanjutkan pekerjaan sesuai kewenangan Anda.</p>
          </div>
        </div>
        <div className="dashboard-shortcuts">
          {allowed
            .filter((m) => m.key !== 'dashboard')
            .map((m) => (
              <Link key={m.key} to={m.path}>
                <i className={m.icon} />
                <span>{m.label}</span>
                <i className="pi pi-arrow-right" />
              </Link>
            ))}
          {allowed.length === 1 && (
            <p className="muted">Belum ada menu tambahan yang diberikan.</p>
          )}
        </div>
      </section>
      <div className="info-note">
        <i className="pi pi-info-circle" />
        <p>
          Nominal masih diproses mencakup Diajukan, Sedang diperiksa, Perlu
          koreksi, dan Valid. Tanggal kebutuhan bukan batas waktu persetujuan.
          Nominal disetujui bukan saldo kas atau pencairan; dashboard belum
          menghitung rekomendasi peringkat.
        </p>
      </div>
      <Dialog
        header="Detail kebutuhan"
        visible={!!detail}
        onHide={() => setDetail(null)}
        style={{ width: '54rem', maxWidth: '96vw' }}
        modal
        draggable={false}
      >
        {detail && (
          <>
            <div className="flex justify-between items-center gap-3">
              <h2>{detail.name}</h2>
              <RequestStatus status={detail.status} />
            </div>
            <RequestDetails
              item={detail}
              showRatings={requests?.scope === 'ALL'}
            />
            <div className="flex justify-end mt-4">
              <Link
                className="dashboard-link"
                to={href(detail, can('approvals'))}
              >
                Buka halaman tindak lanjut <i className="pi pi-arrow-right" />
              </Link>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
