import { useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Checkbox } from 'primereact/checkbox';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { Dropdown } from 'primereact/dropdown';
import { Dialog } from 'primereact/dialog';
import { Toast } from 'primereact/toast';
import { Message } from 'primereact/message';
import { Tag } from 'primereact/tag';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { api, errorMessage } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
const blank = {
  code: '',
  name: '',
  description: '',
  menuKeys: ['dashboard'],
  requestScope: 'OWN',
  canCreateRequests: true,
  approvalStage: 'NONE',
  active: true,
};
export function Roles() {
  const { user } = useAuth(),
    toast = useRef(null);
  const [rows, setRows] = useState([]),
    [catalog, setCatalog] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0),
    [editor, setEditor] = useState(null),
    [values, setValues] = useState(blank),
    [busy, setBusy] = useState(false),
    [formError, setFormError] = useState('');
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError('');
    Promise.all([
      api.get('/roles', { signal: c.signal }),
      api.get('/roles/catalog', { signal: c.signal }),
    ])
      .then(([roles, menus]) => {
        if (!c.signal.aborted) {
          setRows(roles.data.data);
          setCatalog(menus.data.data);
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(errorMessage(e));
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [reload]);
  function open(row) {
    setEditor(row || {});
    setValues(
      row
        ? Object.fromEntries(Object.keys(blank).map((key) => [key, row[key]]))
        : blank,
    );
    setFormError('');
  }
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      if (editor.code) {
        const { code, ...data } = values;
        await api.put('/roles/' + code, { ...data, revision: editor.revision });
      } else await api.post('/roles', values);
      setEditor(null);
      setReload((n) => n + 1);
      toast.current.show({
        severity: 'success',
        summary: 'Hak akses disimpan',
        detail: 'Pengguna dengan hak akses yang diubah perlu masuk kembali.',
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
  function remove(row) {
    confirmDialog({
      header: 'Hapus hak akses',
      message:
        'Hapus ' +
        row.name +
        '? Hak akses yang dipakai pengguna tidak dapat dihapus.',
      acceptLabel: 'Hapus',
      rejectLabel: 'Batal',
      acceptClassName: 'p-button-danger',
      defaultFocus: 'reject',
      accept: async () => {
        setBusy(true);
        try {
          await api.delete('/roles/' + row.code, {
            data: { revision: row.revision },
          });
          setReload((n) => n + 1);
        } catch (e) {
          toast.current.show({
            severity: 'error',
            summary: 'Gagal menghapus',
            detail: errorMessage(e),
          });
        } finally {
          setBusy(false);
        }
      },
    });
  }
  const toggle = (key, checked) =>
    setValues((v) => ({
      ...v,
      menuKeys: checked
        ? [...v.menuKeys, key]
        : v.menuKeys.filter((k) => k !== key),
    }));
  return (
    <>
      <Toast ref={toast} />
      <ConfirmDialog />
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">ADMINISTRATOR</span>
          <h1>Master Hak Akses</h1>
          <p className="muted">
            Buat hak akses dan tentukan menu yang dapat digunakan. Penetapan
            akun dilakukan pada menu Pengguna.
          </p>
        </div>
        <Button
          label="Tambah hak akses"
          icon="pi pi-plus"
          onClick={() => open()}
          disabled={loading || !!error || busy}
        />
      </div>
      {error && <Message severity="error" text={error} />}
      <section className="request-panel">
        <Button
          label="Muat ulang"
          icon="pi pi-refresh"
          text
          onClick={() => setReload((n) => n + 1)}
        />
        <DataTable
          value={rows}
          dataKey="code"
          loading={loading}
          paginator
          rows={10}
          scrollable
          tableStyle={{ minWidth: '50rem' }}
          emptyMessage="Belum ada hak akses."
        >
          <Column field="code" header="Kode" sortable />
          <Column field="name" header="Hak akses" sortable />
          <Column
            header="Menu"
            body={(r) =>
              catalog
                .filter((m) => r.menuKeys.includes(m.key))
                .map((m) => m.label)
                .join(', ')
            }
          />
          <Column
            header="Tahap approval"
            body={(r) =>
              ({
                CHECKER: 'Checker',
                APPROVER: 'Approver',
                NONE: 'Hanya melihat',
              })[r.approvalStage] || 'Hanya melihat'
            }
          />
          <Column
            header="Status"
            body={(r) => (
              <Tag
                value={r.active ? 'Aktif' : 'Nonaktif'}
                severity={r.active ? 'success' : 'secondary'}
              />
            )}
          />
          <Column
            header="Aksi"
            body={(r) => (
              <div className="flex gap-1">
                <Button
                  icon="pi pi-pencil"
                  text
                  aria-label={'Edit ' + r.name}
                  disabled={
                    busy || r.code === 'ADMINISTRATOR' || r.code === user.role
                  }
                  onClick={() => open(r)}
                />
                <Button
                  icon="pi pi-trash"
                  text
                  severity="danger"
                  aria-label={'Hapus ' + r.name}
                  disabled={
                    busy ||
                    ['ADMINISTRATOR', 'PEMOHON', 'KEUANGAN'].includes(r.code) ||
                    r.code === user.role
                  }
                  onClick={() => remove(r)}
                />
              </div>
            )}
          />
        </DataTable>
      </section>
      <div className="info-note">
        <i className="pi pi-info-circle" />
        <p>
          Administrator bawaan dilindungi. Hak akses bawaan tidak dapat dihapus,
          dan hak akses yang sedang dipakai sendiri diubah oleh administrator
          lain.
        </p>
      </div>
      <Dialog
        header={editor?.code ? 'Edit hak akses' : 'Tambah hak akses'}
        visible={!!editor}
        onHide={() => {
          if (!busy) setEditor(null);
        }}
        closable={!busy}
        closeOnEscape={!busy}
        style={{ width: '52rem', maxWidth: '96vw' }}
        modal
        draggable={false}
      >
        {editor && (
          <form onSubmit={save}>
            {formError && <Message severity="error" text={formError} />}
            <div className="request-form-grid">
              <div className="field">
                <label htmlFor="role-code">Kode *</label>
                <InputText
                  id="role-code"
                  value={values.code}
                  onChange={(e) =>
                    setValues((v) => ({
                      ...v,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  maxLength={32}
                  required
                  disabled={busy || !!editor.code}
                />
                <small className="muted">
                  3-32 karakter, huruf besar, angka atau garis bawah. Kode tetap
                  setelah dibuat.
                </small>
              </div>
              <div className="field">
                <label htmlFor="role-name">Nama hak akses *</label>
                <InputText
                  id="role-name"
                  value={values.name}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, name: e.target.value }))
                  }
                  maxLength={80}
                  required
                  disabled={busy}
                />
              </div>
            </div>
            <div className="field mt-4">
              <label htmlFor="role-description">Keterangan</label>
              <InputTextarea
                id="role-description"
                value={values.description}
                onChange={(e) =>
                  setValues((v) => ({ ...v, description: e.target.value }))
                }
                maxLength={500}
                rows={2}
                disabled={busy}
              />
            </div>
            {[
              ['workspace', 'Ruang Kerja'],
              ['master', 'Master Data'],
              ['administrator', 'Administrator'],
            ].map(([key, label]) => (
              <fieldset className="role-permission-group" key={key}>
                <legend>{label}</legend>
                <div className="grid gap-3 md:grid-cols-2">
                  {catalog
                    .filter((m) => m.group === key)
                    .map((m) => (
                      <div className="flex items-center gap-2" key={m.key}>
                        <Checkbox
                          inputId={'role-menu-' + m.key}
                          checked={values.menuKeys.includes(m.key)}
                          onChange={(e) => toggle(m.key, e.checked)}
                          disabled={busy}
                        />
                        <label htmlFor={'role-menu-' + m.key}>{m.label}</label>
                      </div>
                    ))}
                </div>
              </fieldset>
            ))}
            <p className="muted">
              Izin menu mencakup tindakan di dalamnya. Prioritas Pengajuan
              memberi akses perbandingan lintas pemohon yang valid dan riwayat
              hasil perhitungan. Approval memberi kewenangan
              pemeriksaan/keputusan lintas pemohon. Pengguna dan Master Hak
              Akses memberi kewenangan administrasi akun dan izin.
            </p>
            {values.menuKeys.includes('approvals') && (
              <div className="field mb-4">
                <label htmlFor="role-stage">
                  Kewenangan Approval & Koreksi
                </label>
                <Dropdown
                  inputId="role-stage"
                  value={values.approvalStage}
                  options={[
                    { label: 'Hanya melihat', value: 'NONE' },
                    {
                      label: 'Checker - periksa dan koreksi kriteria',
                      value: 'CHECKER',
                    },
                    {
                      label: 'Approver - setujui atau tolak hasil checker',
                      value: 'APPROVER',
                    },
                  ]}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, approvalStage: e.value }))
                  }
                  disabled={busy}
                />
                <small className="muted">
                  Satu hak akses hanya memiliki satu tahap. Checker dan Approver
                  harus pengguna berbeda.
                </small>
              </div>
            )}
            <div className="field">
              <label htmlFor="role-scope">Cakupan daftar permohonan</label>
              <Dropdown
                inputId="role-scope"
                options={[
                  { label: 'Milik sendiri', value: 'OWN' },
                  { label: 'Seluruh pemohon', value: 'ALL' },
                ]}
                value={values.requestScope}
                onChange={(e) =>
                  setValues((v) => ({ ...v, requestScope: e.value }))
                }
                disabled={busy}
              />
            </div>
            <div className="flex gap-2 items-center mt-4">
              <Checkbox
                inputId="role-create"
                checked={values.canCreateRequests}
                onChange={(e) =>
                  setValues((v) => ({ ...v, canCreateRequests: e.checked }))
                }
                disabled={busy}
              />
              <label htmlFor="role-create">
                Boleh membuat dan mengubah permohonan sendiri (memerlukan menu
                Permohonan)
              </label>
            </div>
            <div className="flex gap-2 items-center mt-4">
              <Checkbox
                inputId="role-active"
                checked={values.active}
                onChange={(e) =>
                  setValues((v) => ({ ...v, active: e.checked }))
                }
                disabled={busy}
              />
              <label htmlFor="role-active">Hak akses aktif</label>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <Button
                type="button"
                label="Batal"
                text
                disabled={busy}
                onClick={() => setEditor(null)}
              />
              <Button
                type="submit"
                label="Simpan hak akses"
                icon="pi pi-save"
                loading={busy}
                disabled={!values.menuKeys.length}
              />
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
