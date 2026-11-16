import { useEffect, useRef, useState } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { Dialog } from 'primereact/dialog';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { Toast } from 'primereact/toast';
import { Message } from 'primereact/message';
import { api, errorMessage } from '../../services/api';
const blank = { code: '', name: '', description: '' };
export function Divisions() {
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
      .get('/divisions', { params: query, signal: controller.signal })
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
  function open(item) {
    setEditor(item || {});
    setValues(
      item
        ? {
            code: item.code,
            name: item.name,
            description: item.description || '',
          }
        : blank,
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
    setSaving(true);
    setFormError('');
    setFieldErrors({});
    try {
      if (editor.id) await api.put('/divisions/' + editor.id, values);
      else await api.post('/divisions', values);
      toast.current.show({
        severity: 'success',
        summary: editor.id ? 'Data diperbarui' : 'Data ditambahkan',
        detail: 'Divisi/bagian berhasil disimpan.',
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
      header: 'Hapus divisi/bagian',
      message:
        'Hapus ' +
        item.name +
        ' (' +
        item.code +
        ')? Tindakan ini menghapus data secara permanen.',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Hapus',
      rejectLabel: 'Batal',
      acceptClassName: 'p-button-danger',
      defaultFocus: 'reject',
      accept: async () => {
        setDeleting(item.id);
        try {
          await api.delete('/divisions/' + item.id);
          toast.current.show({
            severity: 'success',
            summary: 'Data dihapus',
            detail: 'Divisi/bagian berhasil dihapus.',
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
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">MASTER DATA</span>
          <h1>Master Divisi/Bagian</h1>
          <p className="muted">
            Kelola daftar divisi atau bagian yang digunakan dalam PRIKAS.
          </p>
        </div>
        <Button
          label="Tambah Divisi/Bagian"
          icon="pi pi-plus"
          onClick={() => open()}
          disabled={!!deleting}
        />
      </div>
      <section
        className="division-panel"
        aria-label="Daftar divisi atau bagian"
      >
        <form
          className="division-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery((q) => ({ ...q, page: 1, search: search.trim() }));
          }}
        >
          <div className="division-search">
            <label htmlFor="division-search" className="sr-only">
              Cari kode atau nama divisi/bagian
            </label>
            <InputText
              id="division-search"
              placeholder="Cari kode atau nama..."
              value={search}
              maxLength={120}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button label="Cari" icon="pi pi-search" type="submit" outlined />
          </div>
          <Button
            label="Muat ulang"
            icon="pi pi-refresh"
            type="button"
            text
            onClick={() => setRevision((v) => v + 1)}
            disabled={loading}
          />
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
              : query.search
                ? 'Tidak ada divisi/bagian yang cocok.'
                : 'Belum ada divisi/bagian. Tambahkan data pertama Anda.'
          }
          tableStyle={{ minWidth: '42rem' }}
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
            style={{ width: '10rem' }}
          />
          <Column field="name" header="Nama Divisi/Bagian" sortable />
          <Column
            field="description"
            header="Keterangan"
            body={(row) => (
              <span className="division-description">
                {row.description || '-'}
              </span>
            )}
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
                  disabled={!!deleting}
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
      <Dialog
        header={editor?.id ? 'Ubah Divisi/Bagian' : 'Tambah Divisi/Bagian'}
        visible={editor !== null}
        onHide={() => {
          if (!saving) setEditor(null);
        }}
        closable={!saving}
        closeOnEscape={!saving}
        style={{ width: '34rem', maxWidth: '94vw' }}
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
          {[
            ['code', 'Kode *', 32],
            ['name', 'Nama divisi/bagian *', 120],
          ].map(([key, label, max]) => (
            <div className="field" key={key}>
              <label htmlFor={'division-' + key}>{label}</label>
              <InputText
                id={'division-' + key}
                value={values[key]}
                onChange={(e) => change(key, e.target.value)}
                maxLength={max}
                required
                disabled={saving}
                invalid={!!fieldErrors[key]}
                aria-describedby={'division-' + key + '-help'}
                autoFocus={key === 'code'}
              />
              <small
                id={'division-' + key + '-help'}
                className={fieldErrors[key] ? 'p-error' : 'muted'}
              >
                {fieldErrors[key] ||
                  (key === 'code'
                    ? 'Maksimal 32 karakter: huruf, angka, tanda hubung atau garis bawah.'
                    : 'Maksimal 120 karakter.')}
              </small>
            </div>
          ))}
          <div className="field">
            <label htmlFor="division-description">Keterangan (opsional)</label>
            <InputTextarea
              id="division-description"
              value={values.description}
              onChange={(e) => change('description', e.target.value)}
              rows={3}
              maxLength={500}
              disabled={saving}
              invalid={!!fieldErrors.description}
              aria-describedby="division-description-help"
            />
            <small
              id="division-description-help"
              className={fieldErrors.description ? 'p-error' : 'muted'}
            >
              {fieldErrors.description || 'Maksimal 500 karakter.'}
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
            />
          </div>
        </form>
      </Dialog>
      <ConfirmDialog />
      <Toast ref={toast} />
    </>
  );
}
