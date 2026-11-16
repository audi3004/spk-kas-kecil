import { Dropdown } from 'primereact/dropdown';
import { InputTextarea } from 'primereact/inputtextarea';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { RequestStatus, requestStatuses } from './RequestStatus';
import { RequestHistory } from './RequestHistory';
import { useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { InputText } from 'primereact/inputtext';
import { Dialog } from 'primereact/dialog';
import { Message } from 'primereact/message';
import { Toast } from 'primereact/toast';
import { Tag } from 'primereact/tag';
import { api, errorMessage } from '../../services/api';
import { RequestDetails } from './RequestDetails';
import { money, date } from './requestFormat';
export function Approvals() {
  const [query, setQuery] = useState({
      page: 1,
      pageSize: 10,
      sort: 'createdAt',
      direction: 'ASC',
      search: '',
      status: 'SUBMITTED',
    }),
    [search, setSearch] = useState(''),
    [items, setItems] = useState([]),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0),
    [detail, setDetail] = useState(null),
    [opening, setOpening] = useState(null),
    [note, setNote] = useState(''),
    [facts, setFacts] = useState({ impact: '', substitute: '' }),
    [saving, setSaving] = useState(false),
    [reviewError, setReviewError] = useState('');
  const toast = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api
      .get('/requests', {
        params: { ...query, scope: 'all', view: 'approval' },
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setItems(data.data);
          setTotal(data.meta.total);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setError(errorMessage(e));
          setItems([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, reload]);
  async function open(row) {
    setOpening(row.id);
    try {
      const { data } = await api.get('/requests/' + row.id);
      setDetail(data.data);
      setFacts({ impact: data.data.impact, substitute: data.data.substitute });
      setNote('');
      setReviewError('');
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
  const dirty =
    !!detail &&
    (facts.impact !== detail.impact || facts.substitute !== detail.substitute);
  const labels = {
    START_REVIEW: 'Mulai pemeriksaan',
    UPDATE_REVIEW: 'Simpan perubahan fakta',
    RETURN: 'Kembalikan untuk koreksi',
    VERIFY: 'Nyatakan valid',
    APPROVE: 'Setujui',
    REJECT: 'Tolak',
  };
  function decide(action) {
    if (saving) return;
    if (action !== 'START_REVIEW' && !note.trim()) {
      setReviewError('Catatan pemeriksaan atau alasan keputusan wajib diisi.');
      return;
    }
    if (
      action !== 'START_REVIEW' &&
      (!facts.impact.trim() || !facts.substitute.trim())
    ) {
      setReviewError('Dampak dan kondisi pengganti wajib diisi.');
      return;
    }
    setReviewError('');
    const target = detail;
    const body = {
      action,
      revision: target.revision,
      note: note.trim(),
      ...(action === 'START_REVIEW' ? {} : facts),
    };
    confirmDialog({
      header: labels[action],
      message:
        (['APPROVE', 'REJECT'].includes(action)
          ? 'Keputusan ini bersifat final. '
          : '') +
        labels[action] +
        ' untuk ' +
        target.name +
        '?',
      acceptLabel: labels[action],
      rejectLabel: 'Batal',
      defaultFocus: 'reject',
      acceptClassName: action === 'REJECT' ? 'p-button-danger' : '',
      accept: async () => {
        setSaving(true);
        try {
          const { data } = await api.post(
            '/requests/' + target.id + '/review',
            body,
          );
          setDetail({ ...target, ...data.data, history: undefined });
          setFacts({
            impact: data.data.impact,
            substitute: data.data.substitute,
          });
          setNote('');
          setReload((n) => n + 1);
          toast.current.show({
            severity: 'success',
            summary: labels[action] + ' berhasil',
          });
          try {
            const latest = await api.get('/requests/' + target.id);
            setDetail(latest.data.data);
            setFacts({
              impact: latest.data.data.impact,
              substitute: latest.data.data.substitute,
            });
          } catch {
            toast.current.show({
              severity: 'warn',
              summary: 'Tindakan tersimpan',
              detail: 'Muat ulang detail untuk melihat riwayat terbaru.',
            });
          }
        } catch (e) {
          setReviewError(
            errorMessage(e) +
              (e.response?.data?.error?.details?.length
                ? ' ' +
                  e.response.data.error.details
                    .map((d) => d.path + ': ' + d.message)
                    .join(' ')
                : ''),
          );
        } finally {
          setSaving(false);
        }
      },
    });
  }
  return (
    <>
      <Toast ref={toast} />
      <ConfirmDialog />
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">PEMERIKSAAN PERMOHONAN</span>
          <h1>Approval &amp; Koreksi</h1>
          <p className="muted">
            Periksa fakta kebutuhan dan tindak lanjuti permohonan yang telah
            diajukan.
          </p>
        </div>
        <Tag value={total + ' pengajuan'} severity="info" />
      </div>
      <section className="request-panel">
        <form
          className="flex flex-wrap items-end gap-3 mb-4"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery((q) => ({ ...q, page: 1, search }));
          }}
        >
          <div className="request-field">
            <label htmlFor="approval-search">Cari nama kebutuhan</label>
            <InputText
              id="approval-search"
              value={search}
              maxLength={190}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="request-field">
            <label htmlFor="approval-status">Status pemeriksaan</label>
            <Dropdown
              inputId="approval-status"
              options={requestStatuses.filter((s) => s.value !== 'DRAFT')}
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
            label="Muat ulang"
            icon="pi pi-refresh"
            text
            onClick={() => setReload((n) => n + 1)}
          />
        </form>
        {error && <Message severity="error" text={error} />}
        <DataTable
          value={items}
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
          scrollable
          tableStyle={{ minWidth: '60rem' }}
          emptyMessage={
            error
              ? 'Daftar gagal dimuat. Silakan muat ulang.'
              : 'Tidak ada pengajuan yang menunggu pemeriksaan.'
          }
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
          <Column header="Pemohon" body={(r) => r.applicant?.name} />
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
          <Column
            header="Status"
            body={(r) => <RequestStatus status={r.status} />}
          />
          <Column
            header="Aksi"
            body={(r) => (
              <Button
                label="Periksa"
                icon="pi pi-eye"
                outlined
                onClick={() => open(r)}
                loading={opening === r.id}
                disabled={!!opening}
              />
            )}
          />
        </DataTable>
      </section>
      <Dialog
        header="Pemeriksaan permohonan"
        visible={!!detail}
        onHide={() => {
          if (!saving) setDetail(null);
        }}
        closable={!saving}
        closeOnEscape={!saving}
        style={{ width: '56rem', maxWidth: '96vw' }}
        modal
        draggable={false}
      >
        {detail && (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2>{detail.name}</h2>
              <RequestStatus status={detail.status} />
            </div>
            <RequestDetails item={detail} showHistory={false} />
            <section className="approval-actions">
              <h3>Pemeriksaan dan keputusan</h3>
              <p className="muted">
                Perubahan dampak dan kondisi pengganti dicatat atas nama
                pemeriksa. Persetujuan tidak otomatis mencairkan dana.
              </p>
              {reviewError && <Message severity="error" text={reviewError} />}
              <div className="flex justify-end mb-3">
                <Button
                  label="Muat ulang detail"
                  icon="pi pi-refresh"
                  text
                  disabled={saving || !!opening}
                  onClick={() => open(detail)}
                />
              </div>
              {detail.status === 'SUBMITTED' && (
                <Button
                  label="Mulai pemeriksaan"
                  icon="pi pi-search"
                  loading={saving}
                  onClick={() => decide('START_REVIEW')}
                />
              )}
              {['UNDER_REVIEW', 'VERIFIED'].includes(detail.status) && (
                <>
                  <div className="request-form-grid">
                    <div className="request-field">
                      <label htmlFor="review-impact">
                        Dampak penundaan dan alasan *
                      </label>
                      <InputTextarea
                        id="review-impact"
                        value={facts.impact}
                        onChange={(e) =>
                          setFacts((v) => ({ ...v, impact: e.target.value }))
                        }
                        rows={5}
                        maxLength={2000}
                        disabled={saving}
                        autoResize
                      />
                    </div>
                    <div className="request-field">
                      <label htmlFor="review-substitute">
                        Kondisi pengganti dan alasan *
                      </label>
                      <InputTextarea
                        id="review-substitute"
                        value={facts.substitute}
                        onChange={(e) =>
                          setFacts((v) => ({
                            ...v,
                            substitute: e.target.value,
                          }))
                        }
                        rows={5}
                        maxLength={2000}
                        disabled={saving}
                        autoResize
                      />
                    </div>
                  </div>
                  <div className="request-field mt-4">
                    <label htmlFor="review-note">
                      Catatan pemeriksaan / alasan keputusan *
                    </label>
                    <InputTextarea
                      id="review-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={3}
                      maxLength={2000}
                      disabled={saving}
                      autoResize
                    />
                    <small className="muted">
                      Catatan terlihat oleh pemohon dan tersimpan dalam riwayat.
                    </small>
                  </div>
                  {detail.status === 'VERIFIED' && dirty && (
                    <Message
                      severity="warn"
                      text="Fakta berubah. Simpan perubahan lalu nyatakan valid kembali sebelum menyetujui."
                    />
                  )}
                  <div className="flex flex-wrap gap-2 mt-4">
                    <Button
                      label="Simpan perubahan fakta"
                      icon="pi pi-save"
                      outlined
                      disabled={saving || !dirty}
                      onClick={() => decide('UPDATE_REVIEW')}
                    />
                    {detail.status === 'UNDER_REVIEW' && (
                      <Button
                        label="Nyatakan valid"
                        icon="pi pi-check"
                        disabled={saving}
                        onClick={() => decide('VERIFY')}
                      />
                    )}
                    {detail.status === 'VERIFIED' && (
                      <Button
                        label="Setujui"
                        icon="pi pi-check-circle"
                        severity="success"
                        disabled={saving || dirty}
                        onClick={() => decide('APPROVE')}
                      />
                    )}
                    <Button
                      label="Kembalikan untuk koreksi"
                      icon="pi pi-undo"
                      severity="warning"
                      outlined
                      disabled={saving}
                      onClick={() => decide('RETURN')}
                    />
                    <Button
                      label="Tolak"
                      icon="pi pi-times"
                      severity="danger"
                      outlined
                      disabled={saving}
                      onClick={() => decide('REJECT')}
                    />
                  </div>
                </>
              )}
              {detail.status === 'RETURNED' && (
                <Message
                  severity="info"
                  text="Menunggu pemohon memperbaiki data dan mengajukan ulang."
                />
              )}
              {['APPROVED', 'REJECTED'].includes(detail.status) && (
                <Message
                  severity={detail.status === 'APPROVED' ? 'success' : 'info'}
                  text="Keputusan sudah dicatat. Permohonan ini terkunci."
                />
              )}
            </section>
            <RequestHistory history={detail.history} />
          </>
        )}
      </Dialog>
    </>
  );
}
