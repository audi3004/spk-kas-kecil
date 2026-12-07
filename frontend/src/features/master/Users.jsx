import { useEffect, useRef, useState } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';
import { Dropdown } from 'primereact/dropdown';
import { Checkbox } from 'primereact/checkbox';
import { Dialog } from 'primereact/dialog';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { Toast } from 'primereact/toast';
import { Tag } from 'primereact/tag';
import { Message } from 'primereact/message';
import { api, errorMessage } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
const blank = {
  username: '',
  name: '',
  roleCode: 'PEMOHON',
  active: true,
  password: '',
  confirmPassword: '',
};
export function Users() {
  const { user, logout, refreshProfile } = useAuth();
  const [query, setQuery] = useState({
      page: 1,
      pageSize: 10,
      sort: 'username',
      direction: 'ASC',
      search: '',
      active: 'true',
    }),
    [search, setSearch] = useState(''),
    [rows, setRows] = useState([]),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(true),
    [loadError, setLoadError] = useState(''),
    [revision, setRevision] = useState(0);
  const [roles, setRoles] = useState([]),
    [roleError, setRoleError] = useState(''),
    [roleLoading, setRoleLoading] = useState(true);
  const [editor, setEditor] = useState(null),
    [values, setValues] = useState(blank),
    [formError, setFormError] = useState(''),
    [fields, setFields] = useState({}),
    [busy, setBusy] = useState(false);
  const [resetUser, setResetUser] = useState(null),
    [password, setPassword] = useState(''),
    [confirmPassword, setConfirmPassword] = useState(''),
    [resetError, setResetError] = useState('');
  const toast = useRef(null);
  const isSelf = editor?.id === user?.id;
  const role = roles.find((item) => item.code === values.roleCode);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    api
      .get('/users', { params: query, signal: controller.signal })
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
    setRoleLoading(true);
    setRoleError('');
    api
      .get('/users/options', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setRoles(data.data.roles);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setRoleError(errorMessage(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setRoleLoading(false);
      });
    return () => controller.abort();
  }, [revision]);
  function open(row) {
    setEditor(row || {});
    setValues(
      row
        ? {
            username: row.username,
            name: row.name,
            roleCode: row.roleCode,
            active: row.active,
            password: '',
            confirmPassword: '',
          }
        : blank,
    );
    setFormError('');
    setFields({});
  }
  function change(key, value) {
    setValues((v) => ({ ...v, [key]: value }));
    setFields((f) => ({ ...f, [key]: undefined }));
  }
  function closeEditor() {
    if (busy) return;
    setEditor(null);
    setValues(blank);
    setFormError('');
    setFields({});
  }
  async function updateSelf(result, id) {
    if (id !== user?.id) return;
    if (result.meta?.sessionsRevoked) await logout();
    else await refreshProfile();
  }
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setFields({});
    setFormError('');
    if (!editor.id && values.password !== values.confirmPassword) {
      setFields({ confirmPassword: 'Konfirmasi password tidak sama.' });
      setFormError('Konfirmasi password tidak sama.');
      return;
    }
    const securityChange =
      editor.id &&
      (editor.roleCode !== values.roleCode ||
        editor.active !== values.active ||
        editor.username.toLowerCase() !== values.username.trim().toLowerCase());
    const perform = async () => {
      setBusy(true);
      try {
        const body = {
          username: values.username,
          name: values.name,
          roleCode: values.roleCode,
          active: values.active,
        };
        const { data } = editor.id
          ? await api.put('/users/' + editor.id, {
              ...body,
              revision: editor.revision,
            })
          : await api.post('/users', { ...body, password: values.password });
        const id = editor.id;
        setEditor(null);
        setValues(blank);
        setRevision((v) => v + 1);
        toast.current.show({
          severity: 'success',
          summary: id ? 'Pengguna diperbarui' : 'Pengguna ditambahkan',
          detail: 'Akun dan hak akses berhasil disimpan.',
        });
        await updateSelf(data, id);
      } catch (error) {
        setFormError(errorMessage(error));
        setFields(
          Object.fromEntries(
            (error.response?.data?.error?.details || []).map((i) => [
              i.path,
              i.message,
            ]),
          ),
        );
      } finally {
        setBusy(false);
      }
    };
    if (securityChange)
      confirmDialog({
        header: 'Konfirmasi perubahan akses',
        message:
          'Perubahan username, role atau status akan mencabut seluruh sesi akun ini. Pengguna perlu login kembali.',
        acceptLabel: 'Simpan Perubahan',
        rejectLabel: 'Batal',
        defaultFocus: 'reject',
        accept: perform,
      });
    else await perform();
  }
  function toggle(row) {
    confirmDialog({
      header: row.active ? 'Nonaktifkan pengguna?' : 'Aktifkan pengguna?',
      message:
        (row.active
          ? 'Akun tidak dapat login dan seluruh sesinya dicabut.'
          : 'Akun dapat login kembali dengan password yang sudah ditetapkan.') +
        ' ' +
        row.username,
      acceptLabel: row.active ? 'Nonaktifkan' : 'Aktifkan',
      rejectLabel: 'Batal',
      defaultFocus: 'reject',
      accept: async () => {
        setBusy(true);
        try {
          await api.put('/users/' + row.id, {
            username: row.username,
            name: row.name,
            roleCode: row.roleCode,
            active: !row.active,
            revision: row.revision,
          });
          setRevision((v) => v + 1);
          toast.current.show({
            severity: 'success',
            summary: 'Status diperbarui',
            detail: row.username,
          });
        } catch (e) {
          toast.current.show({
            severity: 'error',
            summary: 'Perubahan gagal',
            detail: errorMessage(e),
          });
        } finally {
          setBusy(false);
        }
      },
    });
  }
  function showReset(row) {
    setResetUser(row);
    setPassword('');
    setConfirmPassword('');
    setResetError('');
  }
  function closeReset() {
    if (busy) return;
    setResetUser(null);
    setPassword('');
    setConfirmPassword('');
    setResetError('');
  }
  async function reset(e) {
    e.preventDefault();
    if (busy) return;
    setResetError('');
    if (password !== confirmPassword) {
      setResetError('Konfirmasi password tidak sama.');
      return;
    }
    confirmDialog({
      header: 'Reset password pengguna?',
      message:
        'Seluruh sesi ' +
        resetUser.username +
        ' akan dicabut.' +
        (resetUser.id === user?.id
          ? ' Anda perlu login ulang dengan password baru.'
          : ''),
      acceptLabel: 'Reset Password',
      rejectLabel: 'Batal',
      defaultFocus: 'reject',
      accept: async () => {
        setBusy(true);
        try {
          const id = resetUser.id;
          const { data } = await api.post('/users/' + id + '/reset-password', {
            password,
            revision: resetUser.revision,
          });
          setResetUser(null);
          setPassword('');
          setConfirmPassword('');
          setRevision((v) => v + 1);
          toast.current.show({
            severity: 'success',
            summary: 'Password direset',
            detail: 'Pengguna perlu login kembali.',
          });
          await updateSelf(data, id);
        } catch (e) {
          setResetError(
            e.response?.data?.error?.details
              ?.map((issue) => issue.message)
              .join(' ') || errorMessage(e),
          );
        } finally {
          setBusy(false);
        }
      },
    });
  }
  const roleName = (code) => roles.find((r) => r.code === code)?.name || code;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">ADMINISTRASI</span>
          <h1>Pengguna</h1>
          <p className="muted">
            Kelola akun, role, dan status akses pengguna PRIKAS.
          </p>
        </div>
        <Button
          label="Tambah Pengguna"
          icon="pi pi-user-plus"
          disabled={busy || roleLoading || !!roleError}
          onClick={() => open()}
        />
      </div>
      {roleError && (
        <div role="alert" className="mb-4">
          <Message
            severity="error"
            text={'Pilihan role gagal dimuat. ' + roleError}
          />
          <Button
            label="Coba lagi"
            text
            onClick={() => setRevision((v) => v + 1)}
          />
        </div>
      )}
      <section className="division-panel">
        <form
          className="division-toolbar transaction-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery((q) => ({ ...q, page: 1, search: search.trim() }));
          }}
        >
          <div className="division-search">
            <label htmlFor="user-search" className="sr-only">
              Cari username atau nama
            </label>
            <InputText
              id="user-search"
              placeholder="Cari username atau nama..."
              value={search}
              maxLength={120}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button type="submit" label="Cari" icon="pi pi-search" outlined />
          </div>
          <div className="transaction-filters">
            <Dropdown
              inputId="user-role-filter"
              aria-label="Filter role"
              value={query.roleCode || null}
              options={roles}
              optionLabel="name"
              optionValue="code"
              placeholder="Semua role"
              showClear
              loading={roleLoading}
              onChange={(e) =>
                setQuery((q) => ({
                  ...q,
                  page: 1,
                  roleCode: e.value || undefined,
                }))
              }
            />
            <Dropdown
              inputId="user-status-filter"
              aria-label="Filter status"
              value={query.active ?? null}
              options={[
                { label: 'Aktif', value: 'true' },
                { label: 'Nonaktif', value: 'false' },
              ]}
              placeholder="Semua status"
              showClear
              onChange={(e) =>
                setQuery((q) => ({
                  ...q,
                  page: 1,
                  active: e.value ?? undefined,
                }))
              }
            />
            <Button
              type="button"
              label="Muat ulang"
              icon="pi pi-refresh"
              text
              disabled={loading}
              onClick={() => setRevision((v) => v + 1)}
            />
          </div>
        </form>
        {loadError && (
          <div role="alert" className="px-4 pb-4">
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
          scrollable
          tableStyle={{ minWidth: '51rem' }}
          emptyMessage={
            loadError
              ? 'Data belum dapat dimuat.'
              : 'Tidak ada pengguna yang cocok.'
          }
          paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown CurrentPageReport"
          currentPageReportTemplate="{first}-{last} dari {totalRecords} pengguna"
        >
          <Column
            header="No."
            body={(_, o) => o.rowIndex + 1}
            style={{ width: '4rem' }}
          />
          <Column
            field="username"
            header="Username"
            sortable
            body={(row) => (
              <span>
                {row.username}
                {row.id === user?.id && (
                  <small className="muted ml-2">(Anda)</small>
                )}
              </span>
            )}
          />
          <Column field="name" header="Nama" sortable />
          <Column header="Role" body={(row) => roleName(row.roleCode)} />
          <Column
            header="Status"
            body={(row) => (
              <Tag
                value={row.active ? 'Aktif' : 'Nonaktif'}
                severity={row.active ? 'success' : 'secondary'}
              />
            )}
          />
          <Column
            header="Aksi"
            body={(row) => (
              <div className="flex gap-1">
                <Button
                  icon="pi pi-pencil"
                  text
                  rounded
                  aria-label={'Ubah ' + row.username}
                  onClick={() => open(row)}
                  disabled={busy || roleLoading || !!roleError}
                />
                <Button
                  icon="pi pi-key"
                  text
                  rounded
                  aria-label={'Reset password ' + row.username}
                  onClick={() => showReset(row)}
                  disabled={busy}
                />
                <Button
                  icon={row.active ? 'pi pi-ban' : 'pi pi-check-circle'}
                  text
                  rounded
                  severity={row.active ? 'danger' : 'success'}
                  aria-label={
                    (row.active ? 'Nonaktifkan ' : 'Aktifkan ') + row.username
                  }
                  onClick={() => toggle(row)}
                  disabled={busy || row.id === user?.id}
                />
              </div>
            )}
          />
        </DataTable>
      </section>
      <div className="info-note">
        <i className="pi pi-shield" />
        <p>
          Hak akses mengikuti role. Perubahan akses dan reset password mencabut
          sesi pengguna. Role dan status akun Anda sendiri dilindungi agar akses
          Administrator tetap tersedia.
        </p>
      </div>
      <Dialog
        header={editor?.id ? 'Ubah Pengguna' : 'Tambah Pengguna'}
        visible={editor !== null}
        onHide={closeEditor}
        closable={!busy}
        closeOnEscape={!busy}
        style={{ width: '38rem', maxWidth: '94vw' }}
      >
        <form className="grid gap-4" onSubmit={save} autoComplete="off">
          {formError && (
            <div role="alert">
              <Message severity="error" text={formError} />
            </div>
          )}
          {[
            ['username', 'Username *', 50],
            ['name', 'Nama lengkap *', 120],
          ].map(([key, label, max]) => (
            <div className="field" key={key}>
              <label htmlFor={'user-' + key}>{label}</label>
              <InputText
                id={'user-' + key}
                value={values[key]}
                onChange={(e) => change(key, e.target.value)}
                required
                maxLength={max}
                disabled={busy}
                autoComplete="off"
                autoCapitalize={key === 'username' ? 'none' : undefined}
                spellCheck={key === 'username' ? false : undefined}
                invalid={!!fields[key]}
                aria-describedby={'user-' + key + '-help'}
              />
              <small
                id={'user-' + key + '-help'}
                className={fields[key] ? 'p-error' : 'muted'}
              >
                {fields[key] ||
                  (key === 'username'
                    ? '3-50 karakter; huruf, angka, titik, garis bawah atau tanda hubung.'
                    : 'Maksimal 120 karakter.')}
              </small>
            </div>
          ))}
          <div className="field">
            <label htmlFor="user-role">Role *</label>
            <Dropdown
              inputId="user-role"
              value={values.roleCode}
              options={roles}
              optionLabel="name"
              optionValue="code"
              onChange={(e) => change('roleCode', e.value)}
              disabled={busy || isSelf || roleLoading}
              invalid={!!fields.roleCode}
            />
            <small className="p-error">{fields.roleCode}</small>
          </div>
          {role && (
            <div className="user-role-summary">
              <strong>Hak akses {role.name}</strong>
              <p className="muted text-sm">{role.description}</p>
              {role.menuKeys?.includes('approvals') && (
                <p className="muted text-sm">
                  Tahap approval:{' '}
                  {{
                    CHECKER: 'Checker (periksa dan koreksi)',
                    APPROVER: 'Approver (keputusan saja)',
                    NONE: 'Hanya melihat',
                  }[role.approvalStage] || 'Hanya melihat'}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {role.menus.map((menu) => (
                  <Tag key={menu} value={menu} severity="info" />
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Checkbox
              inputId="user-active"
              checked={values.active}
              onChange={(e) => change('active', e.checked)}
              disabled={busy || isSelf}
            />
            <label htmlFor="user-active">Akun aktif</label>
          </div>
          {isSelf && (
            <small className="muted">
              Role dan status akun yang sedang digunakan tidak dapat diubah.
            </small>
          )}
          {!editor?.id && (
            <>
              {[
                ['password', 'Password awal *'],
                ['confirmPassword', 'Konfirmasi password *'],
              ].map(([key, label]) => (
                <div className="field" key={key}>
                  <label htmlFor={'user-' + key}>{label}</label>
                  <Password
                    inputId={'user-' + key}
                    value={values[key]}
                    onChange={(e) => change(key, e.target.value)}
                    feedback={false}
                    toggleMask
                    autoComplete="new-password"
                    inputClassName="w-full"
                    className="w-full"
                    required
                    disabled={busy}
                    invalid={!!fields[key]}
                  />
                  <small className={fields[key] ? 'p-error' : 'muted'}>
                    {fields[key] ||
                      (key === 'password'
                        ? 'Minimal 12 karakter, maksimal 72 byte UTF-8.'
                        : 'Ulangi password yang sama.')}
                  </small>
                </div>
              ))}
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              label="Batal"
              outlined
              disabled={busy}
              onClick={closeEditor}
            />
            <Button
              type="submit"
              label="Simpan"
              icon="pi pi-check"
              loading={busy}
            />
          </div>
        </form>
      </Dialog>
      <Dialog
        header={'Reset Password - ' + (resetUser?.username || '')}
        visible={resetUser !== null}
        onHide={closeReset}
        closable={!busy}
        closeOnEscape={!busy}
        style={{ width: '32rem', maxWidth: '94vw' }}
      >
        <form onSubmit={reset} className="grid gap-4">
          {resetError && (
            <div role="alert">
              <Message severity="error" text={resetError} />
            </div>
          )}
          <p className="muted text-sm">
            Password baru minimal 12 karakter dan maksimal 72 byte UTF-8.
            Seluruh sesi akun ini akan dicabut.
          </p>
          <div className="field">
            <label htmlFor="reset-password">Password baru *</label>
            <Password
              inputId="reset-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              feedback={false}
              toggleMask
              required
              disabled={busy}
              autoComplete="new-password"
              inputClassName="w-full"
              className="w-full"
            />
          </div>
          <div className="field">
            <label htmlFor="reset-password-confirm">
              Konfirmasi password *
            </label>
            <Password
              inputId="reset-password-confirm"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              feedback={false}
              toggleMask
              required
              disabled={busy}
              autoComplete="new-password"
              inputClassName="w-full"
              className="w-full"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              label="Batal"
              outlined
              disabled={busy}
              onClick={closeReset}
            />
            <Button
              type="submit"
              label="Reset Password"
              icon="pi pi-key"
              loading={busy}
            />
          </div>
        </form>
      </Dialog>
      <ConfirmDialog />
      <Toast ref={toast} />
    </>
  );
}
