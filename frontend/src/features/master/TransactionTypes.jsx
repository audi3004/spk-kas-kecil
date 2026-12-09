import { useEffect, useRef, useState } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { Dropdown } from 'primereact/dropdown';
import { Dialog } from 'primereact/dialog';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { Toast } from 'primereact/toast';
import { Message } from 'primereact/message';
import { api, errorMessage } from '../../services/api';
const blank = {
  code: '',
  name: '',
  divisionId: null,
  importanceScore: null,
  example: '',
};
export function TransactionTypes({ embedded = false }) {
  const [query, setQuery] = useState({
    page: 1,
    pageSize: 10,
    sort: 'name',
    direction: 'ASC',
    search: '',
  });
  const [search, setSearch] = useState(''),
    [rows, setRows] = useState([]),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(true),
    [loadError, setLoadError] = useState(''),
    [revision, setRevision] = useState(0);
  const [referenceRevision, setReferenceRevision] = useState(0),
    [options, setOptions] = useState({ divisions: [], importanceLevels: [] }),
    [referenceLoading, setReferenceLoading] = useState(true),
    [referenceError, setReferenceError] = useState('');
  const [editor, setEditor] = useState(null),
    [values, setValues] = useState(blank),
    [saving, setSaving] = useState(false),
    [formError, setFormError] = useState(''),
    [fieldErrors, setFieldErrors] = useState({}),
    [deleting, setDeleting] = useState(null);
  const toast = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    api
      .get('/transaction-types', { params: query, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setRows(data.data);
        setTotal(data.meta.total);
      })
      .catch((e) => {
        if (controller.signal.aborted) return;
        setRows([]);
        setTotal(0);
        setLoadError(errorMessage(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, revision]);
  useEffect(() => {
    const controller = new AbortController();
    setReferenceLoading(true);
    setReferenceError('');
    api
      .get('/transaction-types/options', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setOptions(data.data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setReferenceError(errorMessage(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setReferenceLoading(false);
      });
    return () => controller.abort();
  }, [referenceRevision]);
  const levels = options.importanceLevels.map((level) => ({
    ...level,
    label: level.score + ' - ' + level.name,
  }));
  const selectedLevel = options.importanceLevels.find(
    (level) => level.score === values.importanceScore,
  );
  function open(item) {
    setEditor(item || {});
    setValues(
      item
        ? {
            code: item.code,
            name: item.name,
            divisionId: item.divisionId,
            importanceScore: item.importanceScore,
            example: item.example || '',
          }
        : { ...blank, divisionId: query.divisionId || null },
    );
    setFormError('');
    setFieldErrors({});
  }
  function change(key, value) {
    setValues((v) => ({ ...v, [key]: value }));
    setFieldErrors((e) => ({ ...e, [key]: undefined }));
  }
  async function save(e) {
    e.preventDefault();
    if (saving) return;
    const errors = {};
    if (!values.divisionId) errors.divisionId = 'Pilih bagian.';
    if (!values.importanceScore)
      errors.importanceScore = 'Pilih tingkat kepentingan.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setFormError('Lengkapi isian yang wajib dipilih.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      if (editor.id) await api.put('/transaction-types/' + editor.id, values);
      else await api.post('/transaction-types', values);
      toast.current.show({
        severity: 'success',
        summary: editor.id ? 'Data diperbarui' : 'Data ditambahkan',
        detail: 'Jenis transaksi berhasil disimpan.',
      });
      setEditor(null);
      setRevision((v) => v + 1);
    } catch (e) {
      setFormError(errorMessage(e));
      setFieldErrors(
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
  function remove(item) {
    confirmDialog({
      header: 'Hapus jenis transaksi',
      message:
        'Hapus ' +
        item.name +
        ' (' +
        item.code +
        ')? Data akan dihapus secara permanen.',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Hapus',
      rejectLabel: 'Batal',
      acceptClassName: 'p-button-danger',
      defaultFocus: 'reject',
      accept: async () => {
        setDeleting(item.id);
        try {
          await api.delete('/transaction-types/' + item.id);
          toast.current.show({
            severity: 'success',
            summary: 'Data dihapus',
            detail: 'Jenis transaksi berhasil dihapus.',
          });
          setQuery((q) => ({
            ...q,
            page: Math.min(
              q.page,
              Math.max(1, Math.ceil((total - 1) / q.pageSize)),
            ),
          }));
        } catch (e) {
          toast.current.show({
            severity: 'error',
            summary: 'Hapus gagal',
            detail: errorMessage(e),
          });
        } finally {
          setDeleting(null);
        }
      },
    });
  }
  function refresh() {
    setRevision((v) => v + 1);
    setReferenceRevision((v) => v + 1);
  }
  const referencesUnavailable =
    referenceLoading ||
    !!referenceError ||
    !options.divisions.length ||
    !levels.length;
  return (
    <>
      <div className="page-heading">
        <div>
          {!embedded && <span className="eyebrow muted">MASTER DATA</span>}
          {embedded ? (
            <h2>C1 - Kepentingan Jenis Transaksi</h2>
          ) : (
            <h1>Master Jenis Transaksi</h1>
          )}
          <p className="muted">
            Kelola jenis kebutuhan kas kecil per bagian dan tingkat
            kepentingannya.
          </p>
        </div>
        <Button
          label="Tambah Jenis Transaksi"
          icon="pi pi-plus"
          onClick={() => open()}
          disabled={!!deleting || referencesUnavailable}
        />
      </div>
      {referenceError && (
        <div className="mb-4" role="alert">
          <Message
            severity="error"
            text={
              'Pilihan bagian dan kepentingan gagal dimuat. ' + referenceError
            }
          />
          <Button label="Coba lagi" text onClick={refresh} />
        </div>
      )}
      {!referenceLoading &&
        !referenceError &&
        (!options.divisions.length || !levels.length) && (
          <div className="mb-4">
            <Message
              severity="warn"
              text="Bagian dan skala kepentingan harus tersedia sebelum menambahkan jenis transaksi."
            />
          </div>
        )}
      <section className="division-panel" aria-label="Daftar jenis transaksi">
        <form
          className="division-toolbar transaction-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery((q) => ({ ...q, page: 1, search: search.trim() }));
          }}
        >
          <div className="division-search">
            <label htmlFor="type-search" className="sr-only">
              Cari kode, nama atau contoh penggunaan
            </label>
            <InputText
              id="type-search"
              placeholder="Cari kode, nama atau contoh..."
              value={search}
              maxLength={190}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button label="Cari" icon="pi pi-search" type="submit" outlined />
          </div>
          <div className="transaction-filters">
            <Dropdown
              inputId="type-filter-division"
              aria-label="Filter bagian"
              value={query.divisionId || null}
              options={options.divisions}
              optionLabel="name"
              optionValue="id"
              placeholder="Semua bagian"
              showClear
              loading={referenceLoading}
              disabled={!!referenceError}
              onChange={(e) =>
                setQuery((q) => ({
                  ...q,
                  page: 1,
                  divisionId: e.value || undefined,
                }))
              }
            />
            <Dropdown
              inputId="type-filter-level"
              aria-label="Filter tingkat kepentingan"
              value={query.importanceScore || null}
              options={levels}
              optionLabel="label"
              optionValue="score"
              placeholder="Semua kepentingan"
              showClear
              loading={referenceLoading}
              disabled={!!referenceError}
              onChange={(e) =>
                setQuery((q) => ({
                  ...q,
                  page: 1,
                  importanceScore: e.value || undefined,
                }))
              }
            />
            <Button
              icon="pi pi-refresh"
              label="Muat ulang"
              type="button"
              text
              onClick={refresh}
              disabled={loading || referenceLoading}
            />
          </div>
        </form>
        {loadError && (
          <div className="px-4 pb-4" role="alert">
            <Message severity="error" text={loadError} />
          </div>
        )}
        <DataTable
          value={rows}
          dataKey="id"
          lazy
          paginator
          rows={query.pageSize}
          first={(query.page - 1) * query.pageSize}
          totalRecords={total}
          rowsPerPageOptions={[10, 20, 50]}
          loading={loading}
          sortField={query.sort}
          sortOrder={query.direction === 'ASC' ? 1 : -1}
          onPage={(e) =>
            setQuery((q) => ({ ...q, page: e.page + 1, pageSize: e.rows }))
          }
          onSort={(e) =>
            setQuery((q) => ({
              ...q,
              page: 1,
              sort: e.sortField,
              direction: e.sortOrder === 1 ? 'ASC' : 'DESC',
            }))
          }
          emptyMessage={
            loadError
              ? 'Data belum dapat dimuat.'
              : query.search || query.divisionId || query.importanceScore
                ? 'Tidak ada jenis transaksi yang cocok.'
                : 'Belum ada jenis transaksi.'
          }
          tableStyle={{ minWidth: '68rem' }}
          scrollable
          paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown CurrentPageReport"
          currentPageReportTemplate="{first}-{last} dari {totalRecords} data"
          stripedRows
        >
          <Column
            header="No."
            body={(_, options) => options.rowIndex + 1}
            style={{ width: '4rem' }}
          />
          <Column
            field="code"
            header="Kode"
            sortable
            style={{ width: '12rem' }}
          />
          <Column
            header="Bagian"
            body={(row) => row.division?.name || '-'}
            style={{ width: '12rem' }}
          />
          <Column
            field="name"
            header="Jenis Transaksi"
            sortable
            body={(row) => (
              <span className="division-description">{row.name}</span>
            )}
            style={{ minWidth: '14rem' }}
          />
          <Column
            field="example"
            header="Contoh Penggunaan"
            body={(row) => (
              <span className="division-description">{row.example || '-'}</span>
            )}
            style={{ minWidth: '16rem' }}
          />
          <Column
            field="importanceScore"
            header="Kepentingan"
            sortable
            body={(row) => (
              <span
                className="importance-badge"
                title={row.importanceLevel?.description}
              >
                {row.importanceScore} - {row.importanceLevel?.name}
              </span>
            )}
            style={{ width: '13rem' }}
          />
          <Column
            header="Aksi"
            style={{ width: '8rem' }}
            body={(row) => (
              <div className="flex gap-1">
                <Button
                  icon="pi pi-pencil"
                  text
                  rounded
                  aria-label={'Ubah ' + row.name}
                  onClick={() => open(row)}
                  disabled={!!deleting || referencesUnavailable}
                />
                <Button
                  icon="pi pi-trash"
                  text
                  rounded
                  severity="danger"
                  aria-label={'Hapus ' + row.name}
                  onClick={() => remove(row)}
                  loading={deleting === row.id}
                  disabled={!!deleting}
                />
              </div>
            )}
          />
        </DataTable>
      </section>
      <div className="info-note">
        <i className="pi pi-info-circle" />
        <p>
          Skala kepentingan 1-5 mengikuti definisi yang telah ditetapkan. Nilai
          ini menilai jenis transaksi dan terpisah dari bobot kriteria.
        </p>
      </div>
      <Dialog
        header={editor?.id ? 'Ubah Jenis Transaksi' : 'Tambah Jenis Transaksi'}
        visible={editor !== null}
        onHide={() => {
          if (!saving) setEditor(null);
        }}
        closable={!saving}
        closeOnEscape={!saving}
        style={{ width: '38rem', maxWidth: '94vw' }}
      >
        <form onSubmit={save} className="grid gap-5">
          <p className="muted text-sm">
            Kode harus unik. Kolom bertanda * wajib diisi.
          </p>
          {formError && (
            <div role="alert">
              <Message severity="error" text={formError} />
            </div>
          )}
          <div className="field">
            <label htmlFor="type-division">Bagian *</label>
            <Dropdown
              inputId="type-division"
              value={values.divisionId}
              options={options.divisions}
              optionLabel="name"
              optionValue="id"
              placeholder="Pilih bagian"
              onChange={(e) => change('divisionId', e.value)}
              disabled={saving || referencesUnavailable}
              invalid={!!fieldErrors.divisionId}
              aria-describedby="type-division-help"
            />
            <small id="type-division-help" className="p-error">
              {fieldErrors.divisionId}
            </small>
          </div>
          {[
            ['code', 'Kode *', 32],
            ['name', 'Nama jenis transaksi *', 190],
          ].map(([key, label, max]) => (
            <div className="field" key={key}>
              <label htmlFor={'type-' + key}>{label}</label>
              <InputText
                id={'type-' + key}
                value={values[key]}
                onChange={(e) => change(key, e.target.value)}
                maxLength={max}
                required
                disabled={saving}
                invalid={!!fieldErrors[key]}
                aria-describedby={'type-' + key + '-help'}
              />
              <small
                id={'type-' + key + '-help'}
                className={fieldErrors[key] ? 'p-error' : 'muted'}
              >
                {fieldErrors[key] ||
                  (key === 'code'
                    ? 'Maksimal 32 karakter: huruf, angka, tanda hubung atau garis bawah.'
                    : 'Maksimal 190 karakter.')}
              </small>
            </div>
          ))}
          <div className="field">
            <label htmlFor="type-example">Contoh penggunaan (opsional)</label>
            <InputTextarea
              id="type-example"
              value={values.example}
              onChange={(e) => change('example', e.target.value)}
              rows={3}
              maxLength={500}
              disabled={saving}
              invalid={!!fieldErrors.example}
              aria-describedby="type-example-help"
            />
            <small
              id="type-example-help"
              className={fieldErrors.example ? 'p-error' : 'muted'}
            >
              {fieldErrors.example || 'Maksimal 500 karakter.'}
            </small>
          </div>
          <div className="field">
            <label htmlFor="type-importance">Tingkat kepentingan *</label>
            <Dropdown
              inputId="type-importance"
              value={values.importanceScore}
              options={levels}
              optionLabel="label"
              optionValue="score"
              placeholder="Pilih tingkat kepentingan"
              onChange={(e) => change('importanceScore', e.value)}
              disabled={saving || referencesUnavailable}
              invalid={!!fieldErrors.importanceScore}
              aria-describedby="type-importance-help"
            />
            <small
              id="type-importance-help"
              className={fieldErrors.importanceScore ? 'p-error' : 'muted'}
            >
              {fieldErrors.importanceScore ||
                selectedLevel?.description ||
                'Pilih skala untuk melihat keterangannya.'}
            </small>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              label="Batal"
              outlined
              disabled={saving}
              onClick={() => setEditor(null)}
            />
            <Button
              type="submit"
              label="Simpan"
              icon="pi pi-check"
              loading={saving}
              disabled={referencesUnavailable}
            />
          </div>
        </form>
      </Dialog>
      <ConfirmDialog />
      <Toast ref={toast} />
    </>
  );
}
