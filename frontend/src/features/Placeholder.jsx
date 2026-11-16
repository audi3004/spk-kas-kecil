import { Tag } from 'primereact/tag';
import { Link } from 'react-router-dom';
export function Placeholder({ menu }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">MODUL RUANG KERJA</span>
          <h1>{menu.label}</h1>
          <p className="muted">{menu.description}</p>
        </div>
      </div>
      <section className="empty-state">
        <span className="empty-icon">
          <i className={menu.icon} />
        </span>
        <Tag value="Dalam pengembangan" severity="secondary" />
        <h2>Ruang untuk langkah berikutnya</h2>
        <p>
          Kerangka halaman sudah tersedia. Detail isian, aturan, dan alur fitur
          ini akan dikembangkan setelah pembahasan bersama pemilik project.
        </p>
        <Link to="/dashboard">
          Kembali ke dashboard <i className="pi pi-arrow-right" />
        </Link>
      </section>
    </>
  );
}
export function StatusPage({ forbidden = false }) {
  return (
    <main className="status-page">
      <span className="eyebrow">
        {forbidden ? '403 ? AKSES DITOLAK' : '404 ? TIDAK DITEMUKAN'}
      </span>
      <h1>
        {forbidden
          ? 'Halaman ini di luar kewenangan Anda.'
          : 'Halaman tidak ditemukan.'}
      </h1>
      <Link to="/dashboard">Kembali ke dashboard</Link>
    </main>
  );
}
