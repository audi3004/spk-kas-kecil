import { useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { Dropdown } from 'primereact/dropdown';
import { Checkbox } from 'primereact/checkbox';
import { Dialog } from 'primereact/dialog';
import { Message } from 'primereact/message';
import { Tag } from 'primereact/tag';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { TabView, TabPanel } from 'primereact/tabview';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { Toast } from 'primereact/toast';
import { api, errorMessage } from '../../services/api';
import { WeightResults } from './WeightResults';
const labels = { DRAFT: 'Draft', ACTIVE: 'Aktif', INACTIVE: 'Nonaktif' };
const severity = { DRAFT: 'info', ACTIVE: 'success', INACTIVE: 'secondary' };
function pairs(codes) {
  const sorted = codes.slice().sort();
  const rows = [];
  for (let i = 0; i < sorted.length; i++)
    for (let j = i + 1; j < sorted.length; j++)
      rows.push({
        left: sorted[i],
        right: sorted[j],
        key: sorted[i] + ':' + sorted[j],
      });
  return rows;
}
const draftOf = (model) => ({
  name: model.name,
  criteriaCodes: model.criteriaCodes,
  answers: Object.fromEntries(
    model.answers.map((answer) => [answer.left + ':' + answer.right, answer]),
  ),
});
export function WeightModels() {
  const [options, setOptions] = useState(null),
    [metaError, setMetaError] = useState(''),
    [rows, setRows] = useState([]),
    [total, setTotal] = useState(0),
    [page, setPage] = useState(0),
    [loading, setLoading] = useState(true),
    [revision, setRevision] = useState(0),
    [listError, setListError] = useState('');
  const [model, setModel] = useState(null),
    [draft, setDraft] = useState(null),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(''),
    [error, setError] = useState(''),
    [tab, setTab] = useState(0);
  const [createVisible, setCreateVisible] = useState(false),
    [newName, setNewName] = useState(''),
    [newCodes, setNewCodes] = useState(['C1', 'C2', 'C3', 'C4', 'C5']);
  const toast = useRef(null),
    detailRequest = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    setMetaError('');
    api
      .get('/weight-models/options', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setOptions(data.data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setMetaError(errorMessage(e));
      });
    return () => controller.abort();
  }, [revision]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setListError('');
    api
      .get('/weight-models', {
        params: {
          page: page + 1,
          pageSize: 10,
          sort: 'version',
          direction: 'DESC',
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setRows(data.data);
        setTotal(data.meta.total);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setListError(errorMessage(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision, page]);
  useEffect(() => () => detailRequest.current?.abort(), []);
  function apply(value) {
    setModel(value);
    setDraft(draftOf(value));
    setDirty(false);
    setError('');
  }
  function discard(action) {
    if (!dirty) {
      action();
      return;
    }
    confirmDialog({
      header: 'Perubahan belum disimpan',
      message: 'Abaikan perubahan kuesioner yang belum disimpan?',
      acceptLabel: 'Abaikan',
      rejectLabel: 'Kembali',
      defaultFocus: 'reject',
      accept: action,
    });
  }
  async function load(id) {
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setBusy('load');
    setError('');
    try {
      const { data } = await api.get('/weight-models/' + id, {
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        apply(data.data);
        setTab(0);
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(errorMessage(e));
    } finally {
      if (!controller.signal.aborted) setBusy('');
    }
  }
  async function create(e) {
    e.preventDefault();
    setBusy('create');
    setError('');
    try {
      const { data } = await api.post('/weight-models', {
        name: newName,
        criteriaCodes: newCodes,
      });
      apply(data.data);
      setCreateVisible(false);
      setTab(0);
      setPage(0);
      setRevision((v) => v + 1);
      toast.current.show({
        severity: 'success',
        summary: 'Draft dibuat',
        detail: 'Isi pasangan untuk menghitung bobot.',
      });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  }
  const questionRows = draft ? pairs(draft.criteriaCodes) : [];
  const criterionName = (code) =>
    options?.criteria.find((c) => c.code === code)?.name || code;
  function changeCriteria(code, checked) {
    const codes = checked
      ? [...draft.criteriaCodes, code].sort()
      : draft.criteriaCodes.filter((c) => c !== code);
    const valid = new Set(pairs(codes).map((p) => p.key));
    setDraft((d) => ({
      ...d,
      criteriaCodes: codes,
      answers: Object.fromEntries(
        Object.entries(d.answers).filter(([key]) => valid.has(key)),
      ),
    }));
    setDirty(true);
    setError('');
  }
  function answer(pair, key, value) {
    setDraft((d) => {
      const previous = d.answers[pair.key] || {
        left: pair.left,
        right: pair.right,
        preferred: null,
        intensity: null,
      };
      const next = { ...previous, [key]: value };
      if (key === 'preferred') {
        next.intensity =
          value === 'EQUAL'
            ? 1
            : previous.intensity === 1
              ? null
              : previous.intensity;
      }
      return { ...d, answers: { ...d.answers, [pair.key]: next } };
    });
    setDirty(true);
    setError('');
  }
  async function persist() {
    if (!dirty) return model;
    if (!draft.name.trim()) throw new Error('Nama model wajib diisi.');
    if (draft.criteriaCodes.length < 2)
      throw new Error('Sertakan minimal dua kriteria.');
    const answers = [];
    for (const pair of questionRows) {
      const value = draft.answers[pair.key];
      if (!value?.preferred) continue;
      if (!value.intensity)
        throw new Error(
          'Pilih tingkat kepentingan untuk ' +
            pair.left +
            ' dan ' +
            pair.right +
            '.',
        );
      answers.push({
        left: pair.left,
        right: pair.right,
        preferred: value.preferred,
        intensity: value.intensity,
      });
    }
    const { data } = await api.put('/weight-models/' + model.id, {
      name: draft.name,
      criteriaCodes: draft.criteriaCodes,
      answers,
      revision: model.revision,
    });
    apply(data.data);
    setRevision((v) => v + 1);
    return data.data;
  }
  async function operation(action) {
    setBusy(action);
    setError('');
    try {
      let value = model;
      if (action === 'save' || action === 'calculate') value = await persist();
      if (action !== 'save') {
        const payload = action === 'clone' ? {} : { revision: value.revision };
        const { data } = await api.post(
          '/weight-models/' + value.id + '/' + action,
          payload,
        );
        value = data.data;
        apply(value);
        if (action === 'calculate') setTab(1);
        if (action === 'clone') {
          setTab(0);
          setPage(0);
        }
      }
      setRevision((v) => v + 1);
      toast.current.show({
        severity: 'success',
        summary: {
          save: 'Draft disimpan',
          calculate: 'Bobot dihitung',
          activate: 'Model diaktifkan',
          deactivate: 'Model dinonaktifkan',
          clone: 'Versi draft baru dibuat',
        }[action],
      });
    } catch (e) {
      setError(e.isAxiosError ? errorMessage(e) : e.message || errorMessage(e));
    } finally {
      setBusy('');
    }
  }
  async function removeModel(row) {
    setBusy('delete');
    setError('');
    try {
      await api.delete('/weight-models/' + row.id, {
        data: { revision: row.revision },
      });
      if (model?.id === row.id) {
        setModel(null);
        setDraft(null);
        setDirty(false);
      }
      setPage((p) => Math.min(p, Math.max(0, Math.ceil((total - 1) / 10) - 1)));
      setRevision((v) => v + 1);
      toast.current.show({
        severity: 'success',
        summary: 'Draft dihapus',
        detail: 'Model draft beserta jawaban dan hasil sementaranya dihapus.',
      });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  }
  function confirmDelete(row) {
    confirmDialog({
      header: 'Hapus draft model?',
      message:
        'Hapus v' +
        row.version +
        ' - ' +
        row.name +
        ' secara permanen?' +
        (model?.id === row.id && dirty
          ? ' Perubahan yang belum disimpan juga akan dibuang.'
          : ''),
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Hapus Draft',
      rejectLabel: 'Batal',
      acceptClassName: 'p-button-danger',
      defaultFocus: 'reject',
      accept: () => removeModel(row),
    });
  }
  function useDefault() {
    confirmDialog({
      header: 'Gunakan contoh awal?',
      message:
        'Jawaban pada draft ini akan diganti dengan contoh simulasi untuk kriteria yang disertakan. Tinjau kembali sebelum aktivasi.',
      acceptLabel: 'Gunakan Contoh',
      rejectLabel: 'Batal',
      defaultFocus: 'reject',
      accept: () => {
        const valid = new Set(questionRows.map((pair) => pair.key));
        const answers = options.defaultPreset.answers.filter((a) =>
          valid.has(a.left + ':' + a.right),
        );
        setDraft((d) => ({
          ...d,
          answers: Object.fromEntries(
            answers.map((a) => [a.left + ':' + a.right, { ...a }]),
          ),
        }));
        setDirty(true);
        setError('');
        setTab(0);
      },
    });
  }
  function transition(action) {
    confirmDialog({
      header:
        action === 'activate'
          ? 'Aktifkan model bobot?'
          : 'Nonaktifkan model bobot?',
      message:
        action === 'activate'
          ? 'Model aktif sebelumnya akan dinonaktifkan. Model ini akan dikunci; perubahan berikutnya dibuat sebagai draft baru.'
          : 'Model ini tidak lagi menjadi model aktif. Hasil perhitungan versi ini tetap tersimpan.',
      acceptLabel: action === 'activate' ? 'Aktifkan' : 'Nonaktifkan',
      rejectLabel: 'Batal',
      defaultFocus: 'reject',
      accept: () => operation(action),
    });
  }
  const readOnly = !model?.editable;
  const referenceMethod = model?.result?.method || options?.method;
  const referenceScale = referenceMethod?.scale || options?.scale;
  const legacyMethod = model && model.methodVersion !== options?.method?.id;
  const answered = questionRows.filter((pair) => {
    const a = draft.answers[pair.key];
    return a?.preferred && a.intensity;
  }).length;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">MODEL PEMBOBOTAN</span>
          <h1>Kriteria &amp; Bobot</h1>
          <p className="muted">
            Tentukan bobot melalui pertanyaan perbandingan kriteria. Jawaban
            membentuk matriks dan bobot Fuzzy AHP.
          </p>
        </div>
        <Button
          label="Buat Draft Model"
          icon="pi pi-plus"
          disabled={!!busy || !options}
          onClick={() =>
            discard(() => {
              setNewName('');
              setNewCodes(['C1', 'C2', 'C3', 'C4', 'C5']);
              setError('');
              setCreateVisible(true);
            })
          }
        />
      </div>
      {(metaError || listError) && (
        <div className="mb-4" role="alert">
          <Message severity="error" text={metaError || listError} />
          <Button
            label="Coba lagi"
            text
            onClick={() => setRevision((v) => v + 1)}
          />
        </div>
      )}
      <section className="division-panel mb-5" aria-label="Daftar model bobot">
        <DataTable
          value={rows}
          dataKey="id"
          lazy
          paginator
          rows={10}
          first={page * 10}
          totalRecords={total}
          onPage={(e) => setPage(e.page)}
          loading={loading}
          scrollable
          tableStyle={{ minWidth: '46rem' }}
          emptyMessage="Belum ada model. Buat draft untuk memulai kuesioner."
        >
          <Column header="Versi" body={(row) => 'v' + row.version} />
          <Column field="name" header="Nama Model" />
          <Column
            header="Status"
            body={(row) => (
              <Tag value={labels[row.status]} severity={severity[row.status]} />
            )}
          />
          <Column
            header="Jawaban"
            body={(row) => row.answered + '/' + row.questionCount}
          />
          <Column
            header="CR"
            body={(row) =>
              row.cr === null
                ? '-'
                : (row.cr * 100).toLocaleString('id-ID', {
                    maximumFractionDigits: 3,
                  }) + '%'
            }
          />
          <Column
            header="Aksi"
            body={(row) => (
              <div className="flex gap-1">
                <Button
                  label="Buka"
                  icon="pi pi-arrow-right"
                  text
                  onClick={() => discard(() => load(row.id))}
                  disabled={!!busy || !options}
                />
                {row.editable && (
                  <Button
                    icon="pi pi-trash"
                    severity="danger"
                    text
                    aria-label={'Hapus draft ' + row.name}
                    onClick={() => confirmDelete(row)}
                    disabled={!!busy}
                  />
                )}
              </div>
            )}
          />
        </DataTable>
      </section>
      {error && !createVisible && (
        <div role="alert" className="mb-4">
          <Message severity="error" text={error} />
          {model && (
            <Button
              label="Muat ulang model"
              text
              onClick={() => discard(() => load(model.id))}
              disabled={!!busy}
            />
          )}
        </div>
      )}
      {busy === 'load' && <p role="status">Memuat model...</p>}
      {model && draft && options && (
        <section className="rating-panel">
          <div className="weight-editor-heading">
            <div>
              <h2>
                v{model.version} - {model.name}
              </h2>
              <Tag
                value={labels[model.status]}
                severity={severity[model.status]}
              />
              <span className="muted text-sm ml-3">
                Revisi {model.revision} / {answered} dari {questionRows.length}{' '}
                pasangan dijawab
              </span>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button
                label={
                  readOnly ? 'Buat Versi Draft Baru' : 'Salin ke Draft Baru'
                }
                icon="pi pi-copy"
                outlined
                onClick={() => operation('clone')}
                disabled={!!busy || dirty}
              />
              {!readOnly && (
                <Button
                  label="Hapus Draft"
                  icon="pi pi-trash"
                  severity="danger"
                  outlined
                  onClick={() => confirmDelete(model)}
                  disabled={!!busy}
                />
              )}
              {model.status === 'ACTIVE' ? (
                <Button
                  label="Nonaktifkan"
                  severity="secondary"
                  onClick={() => transition('deactivate')}
                  disabled={!!busy}
                />
              ) : (
                <Button
                  label="Aktifkan"
                  icon="pi pi-check-circle"
                  onClick={() => transition('activate')}
                  disabled={
                    !!busy ||
                    dirty ||
                    legacyMethod ||
                    !model.result?.consistency.consistent
                  }
                />
              )}
            </div>
          </div>
          {readOnly && (
            <div className="my-4">
              <Message
                severity="info"
                text="Model yang pernah aktif dikunci. Gunakan versi draft baru untuk mengubah jawaban atau kriteria."
              />
            </div>
          )}
          {legacyMethod && (
            <Message
              severity="warn"
              text="Model ini memakai skala TFN lama. Buat versi draft baru, hitung ulang, lalu aktifkan untuk memakai tabel terbaru."
            />
          )}
          <TabView activeIndex={tab} onTabChange={(e) => setTab(e.index)}>
            <TabPanel header="Kuesioner">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  operation('save');
                }}
              >
                <div className="field mb-5">
                  <label htmlFor="weight-model-name">Nama model *</label>
                  <InputText
                    id="weight-model-name"
                    value={draft.name}
                    maxLength={120}
                    required
                    disabled={readOnly || !!busy}
                    onChange={(e) => {
                      setDraft((d) => ({ ...d, name: e.target.value }));
                      setDirty(true);
                    }}
                  />
                </div>
                <fieldset className="weight-criteria">
                  <legend>Kriteria yang disertakan (minimal 2)</legend>
                  {options.criteria.map((c) => (
                    <div className="weight-criterion" key={c.code}>
                      <Checkbox
                        inputId={'weight-criterion-' + c.code}
                        checked={draft.criteriaCodes.includes(c.code)}
                        onChange={(e) => changeCriteria(c.code, e.checked)}
                        disabled={readOnly || !!busy}
                      />
                      <label htmlFor={'weight-criterion-' + c.code}>
                        <strong>
                          {c.code} - {c.name}
                        </strong>
                        <small className="muted">{c.description}</small>
                      </label>
                    </div>
                  ))}
                </fieldset>
                <p className="muted text-sm my-4">
                  Untuk setiap pasangan, tentukan mana yang lebih penting dan
                  tingkat perbedaannya. Kriteria yang tidak disertakan tidak
                  memiliki bobot pada model ini. Jawaban boleh disimpan
                  bertahap.
                </p>
                {!readOnly && options.defaultPreset && (
                  <div className="mb-4">
                    <Button
                      type="button"
                      label="Gunakan Contoh Awal"
                      icon="pi pi-sparkles"
                      outlined
                      onClick={useDefault}
                      disabled={!!busy || draft.criteriaCodes.length < 2}
                    />
                    <p className="muted text-sm mt-2">
                      {options.defaultPreset.description}
                    </p>
                  </div>
                )}
                <div className="grid gap-4">
                  {questionRows.map((pair, index) => {
                    const value = draft.answers[pair.key] || {};
                    return (
                      <section className="rating-rule" key={pair.key}>
                        <h3>
                          {index + 1}. Untuk prioritas kas kecil, mana yang
                          lebih penting: {criterionName(pair.left)} atau{' '}
                          {criterionName(pair.right)}?
                        </h3>
                        <div className="weight-question-grid">
                          <div className="field">
                            <label htmlFor={'preferred-' + pair.key}>
                              Pilihan perbandingan
                            </label>
                            <Dropdown
                              inputId={'preferred-' + pair.key}
                              value={value.preferred || null}
                              options={[
                                {
                                  label:
                                    pair.left +
                                    ' - ' +
                                    criterionName(pair.left) +
                                    ' lebih penting',
                                  value: 'LEFT',
                                },
                                { label: 'Sama penting', value: 'EQUAL' },
                                {
                                  label:
                                    pair.right +
                                    ' - ' +
                                    criterionName(pair.right) +
                                    ' lebih penting',
                                  value: 'RIGHT',
                                },
                              ]}
                              placeholder="Pilih jawaban"
                              showClear
                              disabled={readOnly || !!busy}
                              onChange={(e) =>
                                answer(pair, 'preferred', e.value)
                              }
                            />
                          </div>
                          <div className="field">
                            <label htmlFor={'intensity-' + pair.key}>
                              Tingkat kepentingan
                            </label>
                            <Dropdown
                              inputId={'intensity-' + pair.key}
                              value={value.intensity || null}
                              options={referenceScale
                                .filter((s) =>
                                  value.preferred === 'EQUAL'
                                    ? s.value === 1
                                    : s.value > 1,
                                )
                                .map((s) => ({
                                  label: s.value + ' - ' + s.label,
                                  value: s.value,
                                }))}
                              placeholder="Pilih tingkat"
                              disabled={
                                readOnly ||
                                !!busy ||
                                !value.preferred ||
                                value.preferred === 'EQUAL'
                              }
                              onChange={(e) =>
                                answer(pair, 'intensity', e.value)
                              }
                            />
                          </div>
                        </div>
                      </section>
                    );
                  })}
                </div>
                {!readOnly && (
                  <div className="rating-actions">
                    <span className="muted text-sm">
                      {dirty
                        ? 'Perubahan belum disimpan.'
                        : 'Jawaban sesuai draft tersimpan.'}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="submit"
                        label="Simpan Draft"
                        icon="pi pi-save"
                        outlined
                        loading={busy === 'save'}
                        disabled={!!busy || !dirty}
                      />
                      <Button
                        type="button"
                        label="Simpan & Hitung Bobot"
                        icon="pi pi-calculator"
                        onClick={() => operation('calculate')}
                        loading={busy === 'calculate'}
                        disabled={!!busy || draft.criteriaCodes.length < 2}
                      />
                    </div>
                  </div>
                )}
              </form>
            </TabPanel>
            <TabPanel header="Hasil & Konsistensi">
              {dirty ? (
                <Message
                  severity="warn"
                  text="Ada perubahan jawaban/kriteria yang belum dihitung. Simpan dan hitung kembali untuk melihat hasil yang sesuai."
                />
              ) : (
                <WeightResults result={model.result} />
              )}
            </TabPanel>
            <TabPanel header="Metode & Skala">
              <h3>{referenceMethod.name}</h3>
              <p className="muted">
                Profil {referenceMethod.id}. Konsistensi diperiksa pada matriks
                crisp; geometric mean fuzzy, centroid, lalu normalisasi
                menghasilkan bobot akhir. Tabel TFN berikut tersimpan pada
                profil model. Skala terbaru mengikuti tabel proyek yang
                disepakati, dengan batas atas 10 pada skala 8 dan 11 pada skala
                9.
              </p>
              <DataTable value={referenceScale} dataKey="value" scrollable>
                <Column field="value" header="Skala modal (m)" />
                <Column field="label" header="Makna perbandingan" />
                <Column
                  header="TFN (l,m,u)"
                  body={(row) => '(' + row.tfn.join(', ') + ')'}
                />
              </DataTable>
              <p className="muted text-sm mt-4">
                Kebalikan TFN (l,m,u) adalah (1/u,1/m,1/l). RI: 2 kriteria = 0;
                3 = 0,58; 4 = 0,90; 5 = 1,12. Ambang CR 0,10. Pemilihan skala
                fuzzy berbeda dengan rating kondisi 1-5 pada master.
              </p>
            </TabPanel>
          </TabView>
        </section>
      )}
      <div className="info-note">
        <i className="pi pi-info-circle" />
        <p>
          Maksimal satu model aktif. Bobot yang dihasilkan tidak otomatis
          menyetujui atau mencairkan pengajuan; perhitungan peringkat pengajuan
          dikerjakan terpisah.
        </p>
      </div>
      <Dialog
        header="Buat Draft Model Bobot"
        visible={createVisible}
        onHide={() => {
          if (!busy) setCreateVisible(false);
        }}
        closable={!busy}
        style={{ width: '36rem', maxWidth: '94vw' }}
      >
        <form onSubmit={create} className="grid gap-5">
          {error && <Message severity="error" text={error} />}
          <div className="field">
            <label htmlFor="new-weight-name">Nama model *</label>
            <InputText
              id="new-weight-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
              maxLength={120}
              disabled={!!busy}
            />
          </div>
          <fieldset className="weight-criteria">
            <legend>Kriteria disertakan (minimal 2)</legend>
            {options?.criteria.map((c) => (
              <div className="weight-criterion" key={c.code}>
                <Checkbox
                  inputId={'new-weight-' + c.code}
                  checked={newCodes.includes(c.code)}
                  onChange={(e) =>
                    setNewCodes((codes) =>
                      e.checked
                        ? [...codes, c.code].sort()
                        : codes.filter((code) => code !== c.code),
                    )
                  }
                  disabled={!!busy}
                />
                <label htmlFor={'new-weight-' + c.code}>
                  {c.code} - {c.name}
                </label>
              </div>
            ))}
          </fieldset>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              label="Batal"
              outlined
              onClick={() => setCreateVisible(false)}
              disabled={!!busy}
            />
            <Button
              type="submit"
              label="Buat Draft"
              loading={busy === 'create'}
              disabled={!!busy || newCodes.length < 2}
            />
          </div>
        </form>
      </Dialog>
      <ConfirmDialog />
      <Toast ref={toast} />
    </>
  );
}
