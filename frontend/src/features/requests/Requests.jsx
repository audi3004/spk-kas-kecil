import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { money, date } from './requestFormat';
import { RequestDetails } from './RequestDetails';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { ConditionFields } from './ConditionFields';
import { Dropdown } from 'primereact/dropdown';
import { Dialog } from 'primereact/dialog';
import { RequestStatus, requestStatuses } from './RequestStatus';
import { Message } from 'primereact/message';
import { Toast } from 'primereact/toast';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { api, errorMessage } from '../../services/api';
const blank = {
  name: '',
  divisionId: null,
  transactionTypeId: null,
  activity: '',
  amount: '',
  neededDate: '',
  impactRuleId: null,
  substituteRuleId: null,
};
const statuses = requestStatuses;
export function Requests() {
  const [searchParams] = useSearchParams();
  const requestedStatus = searchParams.get('status'),
    detailId = searchParams.get('detail');
  const { user } = useAuth();
  const monitoring =
    user.requestScope === 'ALL' || user.menuKeys?.includes('approvals');
  const canCreate =
    user.canCreateRequests === true && user.menuKeys?.includes('requests');
  const [query, setQuery] = useState({
    page: 1,
    pageSize: 10,
    sort: 'createdAt',
    direction: 'DESC',
    search: '',
    status: requestStatuses.some((s) => s.value === requestedStatus)
      ? requestedStatus
      : undefined,
  });
  const [search, setSearch] = useState(''),
    [rows, setRows] = useState([]),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  const [options, setOptions] = useState({
      divisions: [],
      transactionTypes: [],
    }),
    [optionsError, setOptionsError] = useState(''),
    [optionsLoading, setOptionsLoading] = useState(true);
  const [editor, setEditor] = useState(null),
    [values, setValues] = useState(blank),
    [detail, setDetail] = useState(null),
    [saving, setSaving] = useState(false),
    [formError, setFormError] = useState(''),
    [fields, setFields] = useState({});
  const toast = useRef(null);
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError('');
    api
      .get('/requests', {
        params: { ...query, scope: monitoring ? 'all' : 'mine' },
        signal: c.signal,
      })
      .then(({ data }) => {
        if (c.signal.aborted) return;
        setRows(data.data);
        setTotal(data.meta.total);
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          setError(errorMessage(e));
          setRows([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [query, reload, monitoring]);
  useEffect(() => {
    if (!canCreate) return;
    const c = new AbortController();
    setOptionsLoading(true);
    setOptionsError('');
    api
      .get('/requests/options', { signal: c.signal })
      .then(({ data }) => {
        if (!c.signal.aborted) setOptions(data.data);
      })
      .catch((e) => {
        if (!c.signal.aborted) setOptionsError(errorMessage(e));
      })
      .finally(() => {
        if (!c.signal.aborted) setOptionsLoading(false);
      });
    return () => c.abort();
  }, [canCreate, reload]);
  async function open(row) {
    if (row?.id) {
      setSaving(true);
      try {
        const response = await api.get('/requests/' + row.id);
        row = response.data.data;
      } catch (e) {
        toast.current.show({
          severity: 'error',
          summary: 'Permohonan gagal dimuat',
          detail: errorMessage(e),
        });
        return;
      } finally {
        setSaving(false);
      }
    }
    setEditor(row || {});
    setValues(
      row
        ? Object.fromEntries(Object.keys(blank).map((key) => [key, row[key]]))
        : blank,
    );
    setFields({});
    setFormError('');
  }
  function change(key, value) {
    setValues((v) => ({
      ...v,
      [key]: value,
      ...(key === 'divisionId' ? { transactionTypeId: null } : {}),
    }));
    setFields((f) => ({ ...f, [key]: undefined }));
  }
  async function save(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError('');
    setFields({});
    try {
      const body = {
        ...values,
        amount: String(values.amount || '').replace(',', '.'),
      };
      if (editor.id)
        await api.put('/requests/' + editor.id, {
          ...body,
          revision: editor.revision,
        });
      else await api.post('/requests', body);
      setEditor(null);
      setReload((n) => n + 1);
      toast.current.show({
        severity: 'success',
        summary:
          editor?.status === 'RETURNED'
            ? 'Perbaikan disimpan'
            : 'Draf disimpan',
        detail: 'Periksa data, kemudian gunakan tombol Ajukan.',
      });
    } catch (e) {
      setFormError(errorMessage(e));
      setFields(
        Object.fromEntries(
          (e.response?.data?.error?.details || []).map((i) => [
            i.path,
            i.message,
          ]),
        ),
      );
    } finally {
      setSaving(false);
    }
  }
  function action(row, remove) {
    confirmDialog({
      header: remove ? 'Hapus draf' : 'Ajukan permohonan',
      message: remove
        ? 'Hapus draf ' + row.name + '?'
        : 'Ajukan ' +
          row.name +
          '? Data terkunci selama pemeriksaan dan dapat diperbaiki jika dikembalikan.',
      acceptLabel: remove ? 'Hapus' : 'Ajukan',
      rejectLabel: 'Batal',
      defaultFocus: 'reject',
      acceptClassName: remove ? 'p-button-danger' : '',
      accept: async () => {
        setSaving(true);
        try {
          if (remove)
            await api.delete('/requests/' + row.id, {
              data: { revision: row.revision },
            });
          else
            await api.post('/requests/' + row.id + '/submit', {
              revision: row.revision,
            });
          setQuery((q) => ({ ...q, page: remove ? 1 : q.page }));
          setReload((n) => n + 1);
          toast.current.show({
            severity: 'success',
            summary: remove
              ? 'Draf dihapus'
              : row.status === 'RETURNED'
                ? 'Permohonan diajukan ulang'
                : 'Permohonan diajukan',
          });
        } catch (e) {
          toast.current.show({
            severity: 'error',
            summary: 'Tindakan gagal',
            detail: errorMessage(e),
          });
        } finally {
          setSaving(false);
        }
      },
    });
  }
  const showDetail = useCallback(async (row) => {
    try {
      const { data } = await api.get('/requests/' + row.id);
      setDetail(data.data);
    } catch (e) {
      toast.current.show({
        severity: 'error',
        summary: 'Detail gagal dimuat',
        detail: errorMessage(e),
      });
    }
  }, []);
  useEffect(() => {
    if (
      detailId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        detailId,
      )
    )
      showDetail({ id: detailId });
  }, [detailId, showDetail]);
  const tag = (row) => <RequestStatus status={row.status} />;
  const field = (key, label, control, hint) => (
    <div className="request-field">
      <label htmlFor={'request-' + key}>
        {label} <span aria-hidden="true">*</span>
      </label>
      {control}
      {hint && <small className="muted">{hint}</small>}
      {fields[key] && (
        <small className="p-error" role="alert">
          {fields[key]}
        </small>
      )}
    </div>
  );
  const text = (key, label, max) =>
    field(
      key,
      label,
      <InputText
        id={'request-' + key}
        value={values[key]}
        onChange={(e) => change(key, e.target.value)}
        maxLength={max}
        required
        disabled={saving}
        aria-invalid={!!fields[key]}
      />,
    );
  return (
    <>
      <Toast ref={toast} />
      <ConfirmDialog />
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">PENGAJUAN DANA KAS KECIL</span>
          <h1>Permohonan</h1>
          <p className="muted">
            {monitoring
              ? 'Pantau permohonan seluruh pemohon. Buka detail untuk membaca kebutuhan.'
              : 'Catat kebutuhan Anda, simpan draf, lalu ajukan setelah data diperiksa.'}
          </p>
        </div>
        {canCreate && (
          <Button
            label="Tambah permohonan"
            icon="pi pi-plus"
            onClick={() => open()}
            disabled={optionsLoading || !!optionsError || saving}
          />
        )}
      </div>
      <div className="info-note">
        <i className="pi pi-info-circle" />
        <p>
          {monitoring
            ? 'Daftar menampilkan permohonan seluruh pemohon. Perubahan data hanya untuk permohonan milik sendiri; pemeriksaan dan keputusan tersedia di Approval & Koreksi.'
            : 'Halaman ini menampilkan permohonan milik akun Anda. Data yang diajukan belum berarti disetujui atau dicairkan.'}
        </p>
      </div>
      {error && <Message severity="error" text={error} />}{' '}
      {optionsError && <Message severity="error" text={optionsError} />}
      <section className="panel request-panel">
        <form
          className="flex flex-wrap items-end gap-3 mb-4"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery((q) => ({ ...q, page: 1, search }));
          }}
        >
          <div className="request-field">
            <label htmlFor="request-search">Cari nama kebutuhan</label>
            <InputText
              id="request-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              maxLength={190}
            />
          </div>
          <div className="request-field">
            <label htmlFor="request-status">Status</label>
            <Dropdown
              inputId="request-status"
              options={statuses}
              value={query.status}
              placeholder="Semua status"
              showClear
              onChange={(e) =>
                setQuery((q) => ({
                  ...q,
                  page: 1,
                  status: e.value || undefined,
                }))
              }
            />
          </div>
          <Button type="submit" label="Cari" icon="pi pi-search" outlined />
          <Button
            type="button"
            icon="pi pi-refresh"
            label="Muat ulang"
            text
            onClick={() => setReload((n) => n + 1)}
          />
        </form>
        <DataTable
          value={rows}
          loading={loading}
          lazy
          paginator
          rows={query.pageSize}
          first={(query.page - 1) * query.pageSize}
          totalRecords={total}
          rowsPerPageOptions={[10, 20, 50]}
          onPage={(e) =>
            setQuery((q) => ({ ...q, page: e.page + 1, pageSize: e.rows }))
          }
          sortField={query.sort}
          sortOrder={query.direction === 'ASC' ? 1 : -1}
          onSort={(e) =>
            setQuery((q) => ({
              ...q,
              page: 1,
              sort: e.sortField,
              direction: e.sortOrder === 1 ? 'ASC' : 'DESC',
            }))
          }
          dataKey="id"
          emptyMessage={
            error
              ? 'Data gagal dimuat. Silakan muat ulang.'
              : 'Belum ada permohonan.'
          }
          scrollable
          tableStyle={{ minWidth: '65rem' }}
        >
          <Column
            field="name"
            header="Kebutuhan"
            sortable
            body={(r) => (
              <div>
                <strong>{r.name}</strong>
                <div className="muted">{r.division?.name}</div>
              </div>
            )}
          />
          {monitoring && (
            <Column header="Pemohon" body={(r) => r.applicant?.name || '-'} />
          )}
          <Column
            header="Jenis transaksi"
            body={(r) => r.transactionType?.name}
          />
          <Column
            field="amount"
            header="Nominal"
            sortable
            body={(r) => money(r.amount)}
          />
          <Column
            field="neededDate"
            header="Tanggal kebutuhan"
            sortable
            body={(r) => date(r.neededDate)}
          />
          <Column header="Status" body={tag} />
          <Column
            header="Aksi"
            body={(r) => (
              <div className="flex gap-1">
                <Button
                  icon="pi pi-eye"
                  text
                  rounded
                  aria-label={'Detail ' + r.name}
                  tooltip="Detail"
                  onClick={() => showDetail(r)}
                />
                {canCreate &&
                  r.userId === user.id &&
                  ['DRAFT', 'RETURNED'].includes(r.status) && (
                    <>
                      <Button
                        icon="pi pi-pencil"
                        text
                        rounded
                        aria-label={'Edit ' + r.name}
                        tooltip={
                          r.status === 'RETURNED'
                            ? 'Perbaiki permohonan'
                            : 'Edit draf'
                        }
                        disabled={saving || optionsLoading || !!optionsError}
                        onClick={() => open(r)}
                      />
                      <Button
                        icon="pi pi-send"
                        text
                        rounded
                        aria-label={'Ajukan ' + r.name}
                        tooltip="Ajukan"
                        disabled={saving}
                        onClick={() => action(r, false)}
                      />
                      {r.status === 'DRAFT' && (
                        <Button
                          icon="pi pi-trash"
                          text
                          rounded
                          severity="danger"
                          aria-label={'Hapus ' + r.name}
                          tooltip="Hapus draf"
                          disabled={saving}
                          onClick={() => action(r, true)}
                        />
                      )}
                    </>
                  )}
              </div>
            )}
          />
        </DataTable>
      </section>
      <Dialog
        header={
          editor?.id
            ? editor.status === 'RETURNED'
              ? 'Perbaiki permohonan'
              : 'Edit draf permohonan'
            : 'Tambah permohonan'
        }
        visible={editor !== null}
        onHide={() => {
          if (!saving) setEditor(null);
        }}
        style={{ width: '58rem', maxWidth: '96vw' }}
        modal
        closable={!saving}
        closeOnEscape={!saving}
        draggable={false}
      >
        {editor && (
          <form onSubmit={save}>
            <p className="muted">
              Semua isian bertanda * wajib diisi. Isi fakta kebutuhan; bobot dan
              skor ditentukan melalui proses penilaian.
            </p>
            {editor.status === 'RETURNED' && (
              <Message
                severity="warn"
                text={
                  'Catatan koreksi: ' +
                  (editor.history
                    ?.filter((event) => event.action === 'RETURN')
                    .at(-1)?.note || 'Baca detail riwayat pemeriksaan.')
                }
              />
            )}
            {formError && <Message severity="error" text={formError} />}
            <h3>Informasi kebutuhan</h3>
            <div className="request-form-grid">
              {text('name', 'Nama kebutuhan', 190)}
              {field(
                'divisionId',
                'Divisi / bagian',
                <Dropdown
                  inputId="request-divisionId"
                  options={options.divisions}
                  optionLabel="name"
                  optionValue="id"
                  filter
                  value={values.divisionId}
                  placeholder="Pilih bagian"
                  onChange={(e) => change('divisionId', e.value)}
                  disabled={saving}
                  aria-required="true"
                  aria-invalid={!!fields.divisionId}
                />,
              )}
              {field(
                'transactionTypeId',
                'Jenis transaksi',
                <Dropdown
                  inputId="request-transactionTypeId"
                  options={options.transactionTypes.filter(
                    (t) => t.divisionId === values.divisionId,
                  )}
                  optionLabel="name"
                  optionValue="id"
                  value={values.transactionTypeId}
                  filter
                  placeholder="Pilih jenis transaksi"
                  onChange={(e) => change('transactionTypeId', e.value)}
                  disabled={saving || !values.divisionId}
                  aria-required="true"
                  aria-invalid={!!fields.transactionTypeId}
                />,
                options.transactionTypes.find(
                  (t) => t.id === values.transactionTypeId,
                )?.example,
              )}
              {text('activity', 'Kegiatan terkait', 500)}
              {field(
                'amount',
                'Nominal pengajuan',
                <InputText
                  id="request-amount"
                  inputMode="decimal"
                  value={values.amount}
                  onChange={(e) => change('amount', e.target.value)}
                  placeholder="Contoh: 250000,00"
                  maxLength={19}
                  pattern="[0-9]+([.,][0-9]{1,2})?"
                  required
                  disabled={saving}
                  aria-invalid={!!fields.amount}
                />,
              )}
              {field(
                'neededDate',
                'Tanggal dibutuhkan',
                <InputText
                  id="request-neededDate"
                  type="date"
                  value={values.neededDate}
                  onChange={(e) => change('neededDate', e.target.value)}
                  required
                  disabled={saving}
                  aria-invalid={!!fields.neededDate}
                />,
              )}
            </div>
            <h3>Kondisi kebutuhan</h3>
            {editor.id && !editor.impactSelection && (
              <Message
                severity="info"
                text="Data lama masih tersimpan pada detail. Pilih kategori dampak dan pengganti sebelum menyimpan atau mengajukan kembali."
              />
            )}
            <ConditionFields
              value={values}
              onChange={change}
              options={options}
              disabled={saving}
              errors={fields}
              prefix="request"
            />
            <p className="muted">Lampiran belum tersedia pada tahap ini.</p>
            <div className="flex justify-end gap-2 mt-4">
              <Button
                type="button"
                label="Batal"
                text
                disabled={saving}
                onClick={() => setEditor(null)}
              />
              <Button
                type="submit"
                label={
                  editor?.status === 'RETURNED'
                    ? 'Simpan perbaikan'
                    : 'Simpan draf'
                }
                icon="pi pi-save"
                loading={saving}
              />
            </div>
          </form>
        )}
      </Dialog>
      <Dialog
        header="Detail permohonan"
        visible={!!detail}
        onHide={() => setDetail(null)}
        style={{ width: '48rem', maxWidth: '96vw' }}
        modal
        draggable={false}
      >
        {detail && (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2>{detail.name}</h2>
              {tag(detail)}
            </div>
            <RequestDetails item={detail} showRatings={monitoring} />
          </>
        )}
      </Dialog>
    </>
  );
}
