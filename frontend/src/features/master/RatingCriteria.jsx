import { useSearchParams } from 'react-router-dom';
import { TabView, TabPanel } from 'primereact/tabview';
import { TransactionTypes } from './TransactionTypes';
import { Checkbox } from 'primereact/checkbox';
import { useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { Dropdown } from 'primereact/dropdown';
import { Message } from 'primereact/message';
import { Toast } from 'primereact/toast';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { api, errorMessage } from '../../services/api';
const scoreOptions = [5, 4, 3, 2, 1].map((value) => ({
  label: String(value),
  value,
}));
const bases = [
  { label: 'Jarak tanggal acuan ke tanggal kebutuhan', value: 'NEED_DATE' },
  {
    label: 'Lama pengajuan menunggu sampai tanggal acuan',
    value: 'WAITING_DAYS',
  },
];
const edit = (row) => ({
  revision: row.revision,
  timeBasis: row.timeBasis,
  rules: row.rules.map((rule) => ({
    id: rule.id,
    key: rule.id,
    label: rule.label,
    description: rule.description || '',
    score: rule.score,
    active: rule.active !== false,
    lowerBound: rule.lowerBound ?? '',
    upperBound: rule.upperBound ?? '',
  })),
});
const tabs = [
  { code: 'C1', label: 'Jenis Transaksi', hint: 'Kepentingan kebutuhan' },
  { code: 'C2', label: 'Waktu / Urgensi', hint: 'Jarak waktu pengajuan' },
  { code: 'C3', label: 'Dampak', hint: 'Akibat penundaan' },
  { code: 'C4', label: 'Nominal', hint: 'Rentang nilai pengajuan' },
  { code: 'C5', label: 'Pengganti', hint: 'Ketiadaan alternatif' },
];
export function RatingCriteria() {
  const [searchParams, setSearchParams] = useSearchParams();
  const code = tabs.some((tab) => tab.code === searchParams.get('kriteria'))
    ? searchParams.get('kriteria')
    : 'C1';
  const [items, setItems] = useState([]),
    [draft, setDraft] = useState(null),
    [dirty, setDirty] = useState(false),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(''),
    [details, setDetails] = useState({}),
    [revision, setRevision] = useState(0);
  const toast = useRef(null);
  useEffect(() => {
    if (code === 'C1') {
      setLoading(false);
      setDraft(null);
      setDirty(false);
      setError('');
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setDraft(null);
    setError('');
    setDetails({});
    api
      .get('/rating-criteria', { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setItems(data.data);
        const selected = data.data.find((row) => row.code === code);
        setDraft(selected ? edit(selected) : null);
        if (!selected) setError('Pengaturan kriteria belum tersedia.');
        setDirty(false);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(errorMessage(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision, code]);
  const item = items.find((row) => row.code === code);
  const range = item?.kind === 'MONEY' || item?.kind === 'DAYS';
  function confirmDiscard(action) {
    if (!dirty) {
      action();
      return;
    }
    confirmDialog({
      group: 'rating-editor',
      header: 'Perubahan belum disimpan',
      message: 'Abaikan perubahan yang belum disimpan?',
      acceptLabel: 'Abaikan perubahan',
      rejectLabel: 'Kembali',
      defaultFocus: 'reject',
      accept: action,
    });
  }
  function change(index, key, value) {
    setDraft((d) => ({
      ...d,
      rules: d.rules.map((row, i) =>
        i === index ? { ...row, [key]: value } : row,
      ),
    }));
    setDirty(true);
    setError('');
    setDetails({});
  }
  function add() {
    setDraft((d) => ({
      ...d,
      rules: [
        ...d.rules,
        {
          key: crypto.randomUUID(),
          label: '',
          description: '',
          score: null,
          active: true,
          lowerBound: range && d.rules.length === 0 ? '0' : '',
          upperBound: '',
        },
      ],
    }));
    setDirty(true);
    setError('');
  }
  async function save(e) {
    e.preventDefault();
    if (saving || !draft) return;
    setSaving(true);
    setError('');
    setDetails({});
    try {
      const body = {
        revision: draft.revision,
        timeBasis: draft.timeBasis,
        rules: draft.rules.map((row) => ({
          ...(row.id ? { id: row.id } : {}),
          label: row.label,
          description: row.description,
          score: row.score,
          active: row.active,
          lowerBound: range ? row.lowerBound.trim() : null,
          upperBound:
            range && row.upperBound.trim() ? row.upperBound.trim() : null,
        })),
      };
      const { data } = await api.put('/rating-criteria/' + code, body);
      setItems((rows) =>
        rows.map((row) => (row.code === code ? data.data : row)),
      );
      setDraft(edit(data.data));
      setDirty(false);
      toast.current.show({
        severity: 'success',
        summary: 'Pengaturan tersimpan',
        detail: 'Aturan rating ' + data.data.name + ' berhasil disimpan.',
      });
    } catch (e) {
      setError(errorMessage(e));
      setDetails(
        Object.fromEntries(
          (e.response?.data?.error?.details || []).map((issue) => [
            issue.path,
            issue.message,
          ]),
        ),
      );
    } finally {
      setSaving(false);
    }
  }
  const editor = (
    <>
      {loading && (
        <p role="status" className="muted">
          Memuat pengaturan...
        </p>
      )}
      {error && (
        <div role="alert" className="my-4">
          <Message severity="error" text={error} />
        </div>
      )}
      {!loading && draft && item && (
        <form onSubmit={save} className="rating-panel">
          <div className="rating-panel-heading">
            <div>
              <h2>
                {item.code} - {item.name}
              </h2>
              <p className="muted text-sm">
                {draft.rules.length
                  ? 'Aturan tersimpan dapat disesuaikan di bawah.'
                  : 'Belum ada aturan. Isi sesuai kebijakan yang disepakati.'}{' '}
                Revisi tersimpan: {draft.revision}.
              </p>
            </div>
            <Button
              type="button"
              label="Tambah Kondisi"
              icon="pi pi-plus"
              outlined
              onClick={add}
              disabled={saving || draft.rules.length >= 20}
            />
          </div>
          {code === 'C2' && (
            <div className="field mb-5">
              <label htmlFor="rating-time-basis">Dasar waktu *</label>
              <Dropdown
                inputId="rating-time-basis"
                value={draft.timeBasis}
                options={bases}
                placeholder="Tentukan makna waktu penilaian"
                onChange={(e) => {
                  setDraft((d) => ({ ...d, timeBasis: e.value }));
                  setDirty(true);
                  setError('');
                  setDetails({});
                }}
                disabled={saving}
                invalid={!!details.timeBasis}
                aria-describedby="rating-time-help"
              />
              <small
                id="rating-time-help"
                className={details.timeBasis ? 'p-error' : 'muted'}
              >
                {details.timeBasis ||
                  'Gunakan satu tanggal acuan yang sama untuk satu penilaian. Kebijakan tanggal kebutuhan yang sudah lewat belum ditetapkan.'}
              </small>
            </div>
          )}
          {range && (
            <div className="mb-5">
              <Message
                severity="info"
                text={
                  item.kind === 'MONEY'
                    ? 'Rentang rupiah: batas bawah termasuk, batas atas tidak termasuk. Isi angka tanpa pemisah ribuan; desimal memakai titik.'
                    : 'Rentang hari: batas bawah termasuk, batas atas tidak termasuk. Contoh penulisan 0 sampai kurang dari 8 mencakup hari 0-7.'
                }
              />
              <p className="muted text-sm mt-3">
                Mulai dari 0, susun rentang tanpa celah atau tumpang tindih.
                Kosongkan batas atas hanya pada rentang terakhir. Arah dan
                rating setiap rentang ditentukan Administrator.
              </p>
            </div>
          )}
          {!draft.rules.length && (
            <div className="rating-empty">
              <i className="pi pi-sliders-h" />
              <h3>Aturan belum diisi</h3>
              <p className="muted">
                Tidak ada batas, kategori, atau rating awal yang ditetapkan
                otomatis.
              </p>
            </div>
          )}
          <div className="grid gap-4">
            {draft.rules.map((rule, index) => (
              <section
                key={rule.key}
                className="rating-rule"
                aria-label={'Kondisi ' + (index + 1)}
              >
                <div className="rating-rule-heading">
                  <strong>Kondisi {index + 1}</strong>
                  <Button
                    type="button"
                    icon="pi pi-trash"
                    text
                    severity="danger"
                    aria-label={'Hapus kondisi ' + (index + 1)}
                    disabled={saving}
                    onClick={() => {
                      setDraft((d) => ({
                        ...d,
                        rules: d.rules.filter((_, i) => i !== index),
                      }));
                      setDirty(true);
                      setError('');
                      setDetails({});
                    }}
                  />
                </div>
                {!range && (
                  <div className="flex items-center gap-2 mb-4">
                    <Checkbox
                      inputId={'rating-active-' + index}
                      checked={rule.active}
                      onChange={(e) => change(index, 'active', e.checked)}
                      disabled={saving}
                    />
                    <label htmlFor={'rating-active-' + index}>
                      Aktif sebagai pilihan permohonan
                    </label>
                  </div>
                )}
                <div className="rating-rule-grid">
                  <div className="field">
                    <label htmlFor={'rating-label-' + index}>
                      Nama kondisi *
                    </label>
                    <InputText
                      id={'rating-label-' + index}
                      value={rule.label}
                      required
                      maxLength={120}
                      disabled={saving}
                      onChange={(e) => change(index, 'label', e.target.value)}
                      invalid={!!details['rules.' + index + '.label']}
                    />
                    <small className="p-error">
                      {details['rules.' + index + '.label']}
                    </small>
                  </div>
                  <div className="field">
                    <label htmlFor={'rating-score-' + index}>
                      Rating (1-5) *
                    </label>
                    <Dropdown
                      inputId={'rating-score-' + index}
                      value={rule.score}
                      options={scoreOptions}
                      placeholder="Pilih rating"
                      onChange={(e) => change(index, 'score', e.value)}
                      disabled={saving}
                      invalid={!!details['rules.' + index + '.score']}
                    />
                    <small className="p-error">
                      {details['rules.' + index + '.score']}
                    </small>
                  </div>
                </div>
                {range && (
                  <div className="rating-rule-grid">
                    <div className="field">
                      <label htmlFor={'rating-lower-' + index}>
                        Batas bawah {item.kind === 'MONEY' ? '(Rp)' : '(hari)'}{' '}
                        *
                      </label>
                      <InputText
                        id={'rating-lower-' + index}
                        value={rule.lowerBound}
                        onChange={(e) =>
                          change(index, 'lowerBound', e.target.value)
                        }
                        inputMode={
                          item.kind === 'MONEY' ? 'decimal' : 'numeric'
                        }
                        required
                        disabled={saving}
                        invalid={!!details['rules.' + index + '.lowerBound']}
                      />
                      <small className="p-error">
                        {details['rules.' + index + '.lowerBound']}
                      </small>
                    </div>
                    <div className="field">
                      <label htmlFor={'rating-upper-' + index}>
                        Batas atas (tidak termasuk)
                      </label>
                      <InputText
                        id={'rating-upper-' + index}
                        value={rule.upperBound}
                        placeholder="Kosong = tanpa batas"
                        onChange={(e) =>
                          change(index, 'upperBound', e.target.value)
                        }
                        inputMode={
                          item.kind === 'MONEY' ? 'decimal' : 'numeric'
                        }
                        disabled={saving}
                        invalid={!!details['rules.' + index + '.upperBound']}
                      />
                      <small className="p-error">
                        {details['rules.' + index + '.upperBound']}
                      </small>
                    </div>
                  </div>
                )}
                <div className="field">
                  <label htmlFor={'rating-description-' + index}>
                    Penjelasan kondisi (opsional)
                  </label>
                  <InputTextarea
                    id={'rating-description-' + index}
                    value={rule.description}
                    maxLength={500}
                    rows={2}
                    onChange={(e) =>
                      change(index, 'description', e.target.value)
                    }
                    disabled={saving}
                    invalid={!!details['rules.' + index + '.description']}
                  />
                  <small className="p-error">
                    {details['rules.' + index + '.description']}
                  </small>
                </div>
              </section>
            ))}
          </div>
          <div className="rating-actions">
            <span className="muted text-sm">
              {dirty
                ? 'Ada perubahan yang belum disimpan.'
                : 'Pengaturan sesuai data tersimpan.'}
            </span>
            <Button
              type="submit"
              label="Simpan Pengaturan"
              icon="pi pi-check"
              loading={saving}
              disabled={!dirty || loading}
            />
          </div>
        </form>
      )}
    </>
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">KONFIGURASI PENILAIAN</span>
          <h1>Aturan Rating Kriteria</h1>
          <p className="muted">
            Kelola rating C1-C5 melalui tab di bawah. Jenis transaksi dan
            kepentingannya ada di C1; pilihan dampak dan pengganti ada di C3/C5.
            Bobot Fuzzy AHP dikelola di Kriteria &amp; Bobot.
          </p>
        </div>
        <Button
          label="Muat ulang"
          icon="pi pi-refresh"
          outlined
          disabled={code === 'C1' || loading || saving}
          onClick={() => confirmDiscard(() => setRevision((v) => v + 1))}
        />
      </div>
      <TabView
        className="rating-criteria-tabs"
        activeIndex={tabs.findIndex((tab) => tab.code === code)}
        onTabChange={(event) =>
          confirmDiscard(() => {
            setDirty(false);
            setSearchParams({ kriteria: tabs[event.index].code });
          })
        }
        scrollable
      >
        {tabs.map((tab) => (
          <TabPanel
            key={tab.code}
            header={
              <span className="rating-tab-header">
                <span className="rating-tab-code">{tab.code}</span>
                <span className="rating-tab-copy">
                  <span className="rating-tab-title">{tab.label}</span>
                  <span className="rating-tab-hint">{tab.hint}</span>
                </span>
              </span>
            }
            disabled={saving}
          >
            {tab.code === code &&
              (code === 'C1' ? <TransactionTypes embedded /> : editor)}
          </TabPanel>
        ))}
      </TabView>
      <div className="info-note">
        <i className="pi pi-info-circle" />
        <p>
          Rating setiap kriteria memakai skala 1-5. Kondisi C3/C5 yang aktif
          menjadi pilihan pada Permohonan dan Approval. Perubahan master tidak
          mengubah snapshot hasil prioritas yang sudah disimpan.
        </p>
      </div>
      <ConfirmDialog group="rating-editor" />
      <Toast ref={toast} />
    </>
  );
}
