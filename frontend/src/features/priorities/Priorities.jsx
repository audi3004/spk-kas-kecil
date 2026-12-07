import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { Message } from 'primereact/message';
import { Tag } from 'primereact/tag';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Dialog } from 'primereact/dialog';
import { Toast } from 'primereact/toast';
import { TabView, TabPanel } from 'primereact/tabview';
import { api, errorMessage } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { RequestDetails } from '../requests/RequestDetails';
import { money, date, timestamp } from '../requests/requestFormat';
const policies = [
  { value: 'EXCLUDE', label: 'Pisahkan kebutuhan yang sudah lewat' },
  {
    value: 'CLAMP_ZERO',
    label: 'Sertakan; jarak kebutuhan lewat dianggap 0 hari',
  },
];
const percent = (v) =>
  (Number(v) * 100).toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }) + '%';
export function Priorities() {
  const { user } = useAuth(),
    toast = useRef(null);
  const [options, setOptions] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [revision, setRevision] = useState(0),
    [busy, setBusy] = useState(false),
    [formError, setFormError] = useState(''),
    [tab, setTab] = useState(0),
    [batch, setBatch] = useState(null),
    [detail, setDetail] = useState(null),
    [resultSearch, setResultSearch] = useState('');
  const [values, setValues] = useState({
    name: '',
    referenceDate: '',
    overduePolicy: 'EXCLUDE',
    divisionId: null,
    transactionTypeId: null,
    neededFrom: '',
    neededTo: '',
    search: '',
  });
  const [history, setHistory] = useState([]),
    [historyTotal, setHistoryTotal] = useState(0),
    [historyLoading, setHistoryLoading] = useState(true),
    [historyError, setHistoryError] = useState(''),
    [historySearch, setHistorySearch] = useState(''),
    [query, setQuery] = useState({
      page: 1,
      pageSize: 10,
      sort: 'createdAt',
      direction: 'DESC',
      search: '',
    });
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError('');
    api
      .get('/priorities/options', { signal: c.signal })
      .then(({ data }) => {
        if (c.signal.aborted) return;
        setOptions(data.data);
        setValues((v) => ({
          ...v,
          referenceDate: v.referenceDate || data.data.businessDate,
          name: v.name || 'Prioritas ' + data.data.businessDate,
        }));
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(errorMessage(e));
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [revision]);
  useEffect(() => {
    const c = new AbortController();
    setHistoryLoading(true);
    setHistoryError('');
    api
      .get('/priorities/batches', { params: query, signal: c.signal })
      .then(({ data }) => {
        if (!c.signal.aborted) {
          setHistory(data.data);
          setHistoryTotal(data.meta.total);
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) setHistoryError(errorMessage(e));
      })
      .finally(() => {
        if (!c.signal.aborted) setHistoryLoading(false);
      });
    return () => c.abort();
  }, [query, revision]);
  const change = (key, value) =>
    setValues((v) => ({
      ...v,
      [key]: value,
      ...(key === 'divisionId' ? { transactionTypeId: null } : {}),
    }));
  async function calculate(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFormError('');
    try {
      const body = Object.fromEntries(
        Object.entries(values).filter(
          ([, value]) => value !== '' && value !== null,
        ),
      );
      const { data } = await api.post('/priorities/batches', body);
      setBatch(data.data);
      setResultSearch('');
      setRevision((n) => n + 1);
      toast.current.show({
        severity: 'success',
        summary: 'Perhitungan disimpan',
        detail:
          data.data.rankedCount +
          ' diperingkat, ' +
          data.data.excludedCount +
          ' dipisahkan.',
      });
    } catch (e) {
      setFormError(
        errorMessage(e) +
          ' ' +
          (e.response?.data?.error?.details || [])
            .map((d) => d.path + ': ' + d.message)
            .join(' '),
      );
    } finally {
      setBusy(false);
    }
  }
  async function openHistory(row) {
    setBusy(true);
    try {
      const { data } = await api.get('/priorities/batches/' + row.id);
      setBatch(data.data);
      setResultSearch('');
      setTab(0);
    } catch (e) {
      toast.current.show({
        severity: 'error',
        summary: 'Riwayat gagal dimuat',
        detail: errorMessage(e),
      });
    } finally {
      setBusy(false);
    }
  }
  const rows = (batch?.snapshot.ranked || []).filter(
    (row) =>
      !resultSearch ||
      [
        row.request.name,
        row.request.applicant.name,
        row.request.division.name,
      ].some((v) => v.toLowerCase().includes(resultSearch.toLowerCase())),
  );
  const field = (key, label, input) => (
    <div className="request-field">
      <label htmlFor={'priority-' + key}>{label}</label>
      {input}
    </div>
  );
  return (
    <>
      <Toast ref={toast} />
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">REKOMENDASI KEUANGAN</span>
          <h1>Prioritas Pengajuan</h1>
          <p className="muted">
            Bandingkan permohonan valid dari Checker menggunakan bobot model
            aktif dan rating kriteria. Peringkat membantu keputusan, tanpa
            persetujuan otomatis.
          </p>
        </div>
        <Button
          label="Perbarui referensi"
          icon="pi pi-refresh"
          outlined
          loading={loading}
          disabled={busy}
          onClick={() => setRevision((n) => n + 1)}
        />
      </div>
      {error && <Message severity="error" text={error} />}
      <TabView activeIndex={tab} onTabChange={(e) => setTab(e.index)}>
        <TabPanel header="Perhitungan & hasil">
          <section className="dashboard-panel">
            <div className="dashboard-panel-heading">
              <div>
                <h2>Filter dan acuan perhitungan</h2>
                <p className="muted">
                  Hanya status Valid (VERIFIED). Data yang sudah
                  disetujui/ditolak tidak menjadi kandidat. Maksimal 500
                  kandidat per perhitungan.
                </p>
              </div>
              <Tag
                value={
                  options?.activeModel
                    ? 'Model v' + options.activeModel.version
                    : 'Belum ada model siap'
                }
                severity={options?.canCalculate ? 'success' : 'warning'}
              />
            </div>
            {options?.configurationError && (
              <div className="mb-4">
                <Message severity="warn" text={options.configurationError} />
                {user.menuKeys?.includes('weights') && (
                  <p>
                    <Link className="dashboard-link" to="/kriteria-bobot">
                      Periksa dan aktifkan model di Kriteria & Bobot
                    </Link>
                  </p>
                )}
              </div>
            )}
            {options?.activeModel && (
              <p className="muted">
                Model: <strong>{options.activeModel.name}</strong>.{' '}
                {options.activeModel.weights.some((w) => w.code === 'C2')
                  ? 'C2 mengikuti ' +
                    (options.activeModel.timeBasis === 'WAITING_DAYS'
                      ? 'lama menunggu sejak pengajuan terakhir.'
                      : 'jarak tanggal kebutuhan terhadap tanggal acuan.')
                  : 'Kriteria waktu (C2) tidak disertakan pada model ini.'}
              </p>
            )}
            <form onSubmit={calculate}>
              <div className="priority-filter-grid">
                {field(
                  'name',
                  'Nama perhitungan *',
                  <InputText
                    id="priority-name"
                    value={values.name}
                    onChange={(e) => change('name', e.target.value)}
                    required
                    maxLength={120}
                    disabled={busy}
                  />,
                )}
                {field(
                  'referenceDate',
                  'Tanggal acuan bersama *',
                  <InputText
                    id="priority-referenceDate"
                    type="date"
                    value={values.referenceDate}
                    onChange={(e) => change('referenceDate', e.target.value)}
                    required
                    disabled={busy}
                  />,
                )}
                {field(
                  'divisionId',
                  'Bagian',
                  <Dropdown
                    inputId="priority-divisionId"
                    options={options?.divisions || []}
                    optionLabel="name"
                    optionValue="id"
                    filter
                    showClear
                    placeholder="Semua bagian"
                    value={values.divisionId}
                    onChange={(e) => change('divisionId', e.value)}
                    disabled={busy}
                  />,
                )}
                {field(
                  'transactionTypeId',
                  'Jenis transaksi',
                  <Dropdown
                    inputId="priority-transactionTypeId"
                    options={(options?.transactionTypes || []).filter(
                      (t) =>
                        !values.divisionId ||
                        t.divisionId === values.divisionId,
                    )}
                    optionLabel="name"
                    optionValue="id"
                    filter
                    showClear
                    placeholder="Semua jenis"
                    value={values.transactionTypeId}
                    onChange={(e) => change('transactionTypeId', e.value)}
                    disabled={busy}
                  />,
                )}
                {field(
                  'neededFrom',
                  'Tanggal kebutuhan mulai',
                  <InputText
                    id="priority-neededFrom"
                    type="date"
                    value={values.neededFrom}
                    onChange={(e) => change('neededFrom', e.target.value)}
                    disabled={busy}
                  />,
                )}
                {field(
                  'neededTo',
                  'Tanggal kebutuhan sampai',
                  <InputText
                    id="priority-neededTo"
                    type="date"
                    min={values.neededFrom || undefined}
                    value={values.neededTo}
                    onChange={(e) => change('neededTo', e.target.value)}
                    disabled={busy}
                  />,
                )}
                {field(
                  'search',
                  'Cari nama kebutuhan',
                  <InputText
                    id="priority-search"
                    value={values.search}
                    maxLength={120}
                    onChange={(e) => change('search', e.target.value)}
                    disabled={busy}
                  />,
                )}
                {field(
                  'overduePolicy',
                  'Kebutuhan yang sudah lewat *',
                  <Dropdown
                    inputId="priority-overduePolicy"
                    options={policies}
                    value={values.overduePolicy}
                    onChange={(e) => change('overduePolicy', e.value)}
                    disabled={busy}
                  />,
                )}
              </div>
              <p className="muted text-sm">
                Tanggal acuan digunakan bersama untuk rating waktu; data yang
                dibaca adalah data saat tombol hitung ditekan, bukan
                rekonstruksi status pada masa lalu. Filter mengubah kelompok
                yang dibandingkan.
              </p>
              {formError && <Message severity="error" text={formError} />}
              <div className="flex justify-end mt-4">
                <Button
                  type="submit"
                  label="Hitung & simpan peringkat"
                  icon="pi pi-sort-amount-down"
                  loading={busy}
                  disabled={loading || !options?.canCalculate || !!error}
                />
              </div>
            </form>
          </section>
          {batch && (
            <>
              <section className="dashboard-panel">
                <div className="dashboard-panel-heading">
                  <div>
                    <h2>{batch.name}</h2>
                    <p className="muted">
                      Acuan {date(batch.referenceDate)} / model v
                      {batch.modelVersion} / dibuat {timestamp(batch.createdAt)}{' '}
                      oleh {batch.createdByName}
                    </p>
                  </div>
                  <Tag value="Snapshot tersimpan" severity="info" />
                </div>
                <div className="dashboard-metrics">
                  <div className="dashboard-metric">
                    <span>Kandidat valid</span>
                    <strong>{batch.candidateCount}</strong>
                  </div>
                  <div className="dashboard-metric">
                    <span>Berhasil diperingkat</span>
                    <strong>{batch.rankedCount}</strong>
                    <small>{money(batch.totalAmount)}</small>
                  </div>
                  <div className="dashboard-metric">
                    <span>Dipisahkan</span>
                    <strong>{batch.excludedCount}</strong>
                    <small>Periksa alasan di bawah</small>
                  </div>
                </div>
                <Message
                  severity="info"
                  text="Hasil memakai filter dan snapshot saat disimpan. Mengubah filter di atas tidak mengubah hasil ini; jalankan perhitungan baru."
                />
                <details className="mt-4">
                  <summary>Filter dan bobot yang digunakan</summary>
                  <p className="muted">
                    Bagian:{' '}
                    {batch.snapshot.filters.divisionId
                      ? batch.snapshot.ranked
                          .concat(batch.snapshot.excluded)
                          .find(
                            (r) =>
                              r.request.divisionId ===
                              batch.snapshot.filters.divisionId,
                          )?.request.division.name ||
                        batch.snapshot.filters.divisionId
                      : 'Semua'}
                    . Pencarian: {batch.snapshot.filters.search || '-'}.
                    Kebutuhan: {date(batch.snapshot.filters.neededFrom)} sampai{' '}
                    {date(batch.snapshot.filters.neededTo)}. Kebijakan lewat:{' '}
                    {
                      policies.find((p) => p.value === batch.overduePolicy)
                        ?.label
                    }
                    .
                  </p>
                  <DataTable value={batch.snapshot.model.result.weights}>
                    <Column field="code" header="Kode" />
                    <Column field="name" header="Kriteria" />
                    <Column header="Bobot" body={(w) => percent(w.weight)} />
                  </DataTable>
                  <p className="muted">
                    Skor = jumlah bobot x (rating / 5). Skala 1-5 berlaku tetap,
                    bukan normalisasi berdasarkan nilai terbesar dalam hasil
                    filter.
                  </p>
                </details>
              </section>
              <section className="dashboard-panel">
                <div className="dashboard-panel-heading">
                  <div>
                    <h2>Urutan rekomendasi</h2>
                    <p className="muted">
                      Skor lebih besar ditempatkan lebih tinggi; peringkat
                      memakai nilai sebelum pembulatan tampilan. Skor sama
                      mendapat peringkat sama (1, 1, 3); urutan tampilan memakai
                      tanggal kebutuhan, pengajuan, lalu ID.
                    </p>
                  </div>
                  <InputText
                    aria-label="Cari dalam hasil tersimpan"
                    placeholder="Cari kebutuhan / pemohon / bagian"
                    value={resultSearch}
                    onChange={(e) => setResultSearch(e.target.value)}
                  />
                </div>
                <DataTable
                  value={rows}
                  dataKey="request.id"
                  paginator
                  rows={10}
                  rowsPerPageOptions={[10, 20, 50]}
                  scrollable
                  tableStyle={{ minWidth: '60rem' }}
                  emptyMessage="Tidak ada kandidat yang dapat diperingkat atau cocok dengan pencarian."
                >
                  <Column
                    field="rank"
                    header="Peringkat"
                    body={(r) => (
                      <Tag
                        value={'#' + r.rank}
                        severity={r.rank === 1 ? 'success' : 'info'}
                      />
                    )}
                  />
                  <Column
                    header="Kebutuhan"
                    body={(r) => (
                      <div>
                        <strong>{r.request.name}</strong>
                        <div className="muted">{r.request.division.name}</div>
                      </div>
                    )}
                  />
                  <Column
                    header="Pemohon"
                    body={(r) => r.request.applicant.name}
                  />
                  <Column
                    header="Nominal"
                    body={(r) => money(r.request.amount)}
                  />
                  <Column
                    header="Tanggal kebutuhan"
                    body={(r) => date(r.request.neededDate)}
                  />
                  <Column
                    header="Skor"
                    body={(r) => <strong>{percent(r.score)}</strong>}
                  />
                  <Column
                    header="Rincian"
                    body={(r) => (
                      <Button
                        label="Lihat skor"
                        icon="pi pi-calculator"
                        text
                        onClick={() => setDetail(r)}
                      />
                    )}
                  />
                </DataTable>
              </section>
              {batch.excludedCount > 0 && (
                <section className="dashboard-panel">
                  <h2>Belum diperingkat</h2>
                  <p className="muted">
                    Data tidak diberi skor nol. Lengkapi pemeriksaan atau ubah
                    filter/kebijakan, lalu hitung kembali.
                  </p>
                  <DataTable
                    value={batch.snapshot.excluded}
                    dataKey="request.id"
                    paginator
                    rows={10}
                    scrollable
                    tableStyle={{ minWidth: '45rem' }}
                  >
                    <Column header="Kebutuhan" body={(r) => r.request.name} />
                    <Column
                      header="Bagian"
                      body={(r) => r.request.division.name}
                    />
                    <Column
                      header="Alasan"
                      body={(r) => (
                        <ul>
                          {r.reasons.map((reason) => (
                            <li key={reason}>{reason}</li>
                          ))}
                        </ul>
                      )}
                    />
                    <Column
                      header="Detail"
                      body={(r) => (
                        <Button
                          icon="pi pi-eye"
                          text
                          aria-label={'Detail ' + r.request.name}
                          onClick={() => setDetail(r)}
                        />
                      )}
                    />
                  </DataTable>
                </section>
              )}
            </>
          )}
          {!batch && (
            <section className="dashboard-panel">
              <h2>Belum ada hasil yang dibuka</h2>
              <p className="muted">
                Tentukan filter dan hitung, atau buka riwayat. Sistem tidak
                mengaktifkan model atau menyetujui pengajuan secara otomatis.
              </p>
            </section>
          )}
        </TabPanel>
        <TabPanel header="Riwayat perhitungan">
          <section className="dashboard-panel">
            <form
              className="flex flex-wrap gap-3 mb-4"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery((q) => ({ ...q, page: 1, search: historySearch }));
              }}
            >
              <InputText
                aria-label="Cari nama perhitungan"
                placeholder="Cari nama perhitungan"
                value={historySearch}
                maxLength={120}
                onChange={(e) => setHistorySearch(e.target.value)}
              />
              <Button label="Cari" icon="pi pi-search" outlined type="submit" />
            </form>
            {historyError && <Message severity="error" text={historyError} />}
            <DataTable
              value={history}
              dataKey="id"
              loading={historyLoading}
              lazy
              paginator
              rows={query.pageSize}
              first={(query.page - 1) * query.pageSize}
              totalRecords={historyTotal}
              onPage={(e) =>
                setQuery((q) => ({ ...q, page: e.page + 1, pageSize: e.rows }))
              }
              scrollable
              tableStyle={{ minWidth: '55rem' }}
              emptyMessage="Belum ada riwayat perhitungan."
            >
              <Column field="name" header="Perhitungan" />
              <Column header="Acuan" body={(r) => date(r.referenceDate)} />
              <Column field="modelVersion" header="Versi model" />
              <Column field="rankedCount" header="Diperingkat" />
              <Column field="excludedCount" header="Dipisahkan" />
              <Column header="Dibuat" body={(r) => timestamp(r.createdAt)} />
              <Column field="createdByName" header="Oleh" />
              <Column
                header="Hasil"
                body={(r) => (
                  <Button
                    label="Buka"
                    icon="pi pi-eye"
                    text
                    disabled={busy}
                    onClick={() => openHistory(r)}
                  />
                )}
              />
            </DataTable>
          </section>
        </TabPanel>
      </TabView>
      <div className="info-note">
        <i className="pi pi-info-circle" />
        <p>
          Bobot berasal dari Fuzzy AHP model aktif, sedangkan hasil peringkat
          memakai agregasi rating terverifikasi. Rekomendasi tidak otomatis
          menjadi persetujuan, alokasi anggaran, atau pencairan. Hasil lama
          tetap dapat dibaca meskipun status pengajuan atau master berubah.
        </p>
      </div>
      <Dialog
        header="Rincian skor prioritas"
        visible={!!detail}
        onHide={() => setDetail(null)}
        style={{ width: '60rem', maxWidth: '96vw' }}
        modal
        draggable={false}
      >
        {detail && (
          <>
            <h2>{detail.request.name}</h2>
            <RequestDetails
              item={detail.request}
              showHistory={false}
              showRatings
            />
            <p className="muted">
              Checker: {detail.verification?.actorName || 'Belum tersedia'} /{' '}
              {timestamp(detail.verification?.createdAt)}. Informasi ini adalah
              snapshot perhitungan.
            </p>
            {detail.score !== undefined && (
              <h3>
                Peringkat #{detail.rank} / skor {percent(detail.score)}
              </h3>
            )}
            {detail.reasons && (
              <Message severity="warn" text={detail.reasons.join(' ')} />
            )}
            <DataTable
              value={detail.ratings}
              scrollable
              tableStyle={{ minWidth: '42rem' }}
            >
              <Column field="code" header="Kriteria" />
              <Column field="label" header="Kondisi / aturan" />
              <Column header="Bobot" body={(r) => percent(r.weight)} />
              <Column field="rating" header="Rating (1-5)" />
              <Column
                header="Sumber rating"
                body={(r) =>
                  ({
                    MASTER_TRANSACTION_TYPE: 'Master jenis transaksi',
                    CHECKER_SNAPSHOT: 'Hasil verifikasi Checker',
                    AMOUNT_RULE: 'Aturan nominal',
                    NEED_DATE: 'Jarak tanggal kebutuhan',
                    WAITING_DAYS: 'Lama menunggu',
                  })[r.source] || r.source
                }
              />
              <Column
                header="Nilai acuan"
                body={(r) =>
                  r.code === 'C2'
                    ? r.value + ' hari'
                    : r.code === 'C4'
                      ? money(r.value)
                      : r.code === 'C1'
                        ? r.value
                        : r.label
                }
              />
              <Column
                header="Normalisasi"
                body={(r) => r.normalized.toFixed(4)}
              />
              <Column
                header="Kontribusi"
                body={(r) => percent(r.contribution)}
              />
            </DataTable>
            {user.menuKeys?.includes('approvals') && (
              <p>
                <Link
                  className="dashboard-link"
                  to={
                    '/approval-koreksi?status=VERIFIED&detail=' +
                    detail.request.id
                  }
                >
                  Buka status pengajuan terkini{' '}
                  <i className="pi pi-arrow-right" />
                </Link>
              </p>
            )}
          </>
        )}
      </Dialog>
    </>
  );
}
