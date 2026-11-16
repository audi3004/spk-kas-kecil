import { Link } from 'react-router-dom';
import { Tag } from 'primereact/tag';
import { useAuth } from '../../contexts/AuthContext';
import { menus, roleLabels } from '../../app/menu';
const descriptions = {
  PEMOHON:
    'Ajukan kebutuhan dan pantau perkembangannya dalam satu ruang kerja.',
  KEUANGAN:
    'Pantau kebutuhan, verifikasi pengajuan, dan tentukan tindak lanjut.',
  ADMINISTRATOR:
    'Kelola konfigurasi model, data referensi, dan akses pengguna.',
};
export function Dashboard() {
  const { user } = useAuth();
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">
            RUANG KERJA / {roleLabels[user.role].toUpperCase()}
          </span>
          <h1>Dashboard</h1>
          <p className="muted">{descriptions[user.role]}</p>
        </div>
        <Tag value="Lingkungan simulasi" severity="info" />
      </div>
      <section className="welcome-panel">
        <div>
          <span className="eyebrow">SELAMAT DATANG KEMBALI</span>
          <h2>Halo, {user.name}.</h2>
          <p>
            Fondasi ruang kerja Anda telah tersedia.
            <br />
            Detail fitur akan dikembangkan secara bertahap.
          </p>
        </div>
        <i className="pi pi-building welcome-icon" />
      </section>
      <h2 className="section-title">Akses cepat</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {menus
          .filter((m) => m.path !== '/dashboard' && m.roles.includes(user.role))
          .map((m) => (
            <Link className="feature-card" to={m.path} key={m.path}>
              <span className="feature-icon">
                <i className={m.icon} />
              </span>
              <h3>{m.label}</h3>
              <p className="muted">{m.description}</p>
              <span className="card-link">
                Buka halaman <i className="pi pi-arrow-right" />
              </span>
            </Link>
          ))}
      </div>
      <div className="info-note">
        <i className="pi pi-info-circle" />
        <p>
          Hasil prioritas nantinya merupakan rekomendasi pendukung keputusan.
          Persetujuan dan pencairan tetap mengikuti kewenangan serta proses yang
          disepakati.
        </p>
      </div>
    </>
  );
}
