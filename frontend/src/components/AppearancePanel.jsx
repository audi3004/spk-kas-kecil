import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { Button } from 'primereact/button';
import { useAppearance } from '../contexts/AppearanceContext';
export function AppearancePanel({ visible, onHide }) {
  const { preferences, update, reset, themeError } = useAppearance();
  return (
    <Dialog
      header="Pengaturan Tampilan"
      visible={visible}
      onHide={onHide}
      style={{ width: '28rem', maxWidth: '94vw' }}
    >
      <p className="muted">Sesuaikan kenyamanan ruang kerja Anda.</p>
      <div className="grid gap-5">
        {[
          [
            'color',
            'Tema warna',
            [
              { label: 'Biru', value: 'blue' },
              { label: 'Hijau', value: 'green' },
            ],
          ],
          [
            'mode',
            'Mode tampilan',
            [
              { label: 'Terang', value: 'light' },
              { label: 'Gelap', value: 'dark' },
              { label: 'Mengikuti sistem', value: 'system' },
            ],
          ],
          [
            'scale',
            'Skala antarmuka',
            [
              { label: 'Kecil ? 14 px', value: 'small' },
              { label: 'Normal ? 16 px', value: 'normal' },
              { label: 'Besar ? 18 px', value: 'large' },
            ],
          ],
        ].map(([key, label, options]) => (
          <div className="field" key={key}>
            <label htmlFor={key}>{label}</label>
            <Dropdown
              inputId={key}
              value={preferences[key]}
              options={options}
              onChange={(e) => update(key, e.value)}
            />
          </div>
        ))}
        {themeError && <p role="alert">Tema gagal dimuat. Coba kembali.</p>}
        <Button
          label="Kembali ke pengaturan awal"
          icon="pi pi-refresh"
          outlined
          onClick={reset}
        />
      </div>
    </Dialog>
  );
}
