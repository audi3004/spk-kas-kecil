import { firstMenuPath } from '../../app/menu';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { InputText } from 'primereact/inputtext';
import { Password } from 'primereact/password';
import { Button } from 'primereact/button';
import { Message } from 'primereact/message';
import { useAuth } from '../../contexts/AuthContext';
import { errorMessage } from '../../services/api';
export function Login() {
  const { user, login } = useAuth();
  const [username, setUsername] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  if (user) return <Navigate to={firstMenuPath(user)} replace />;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login({ username, password });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <section className="login-story">
        <div className="brand-mark">P</div>
        <span className="eyebrow">PRIKAS / PT RAJASA MITRAMEDIA</span>
        <h1>
          Kebutuhan terarah.
          <br />
          Keputusan lebih terukur.
        </h1>
        <p>Sistem pendukung keputusan prioritas pengajuan dana kas kecil.</p>
      </section>
      <section className="login-form">
        <div className="w-full max-w-sm">
          <span className="eyebrow muted">SELAMAT DATANG</span>
          <h2>Masuk ke PRIKAS</h2>
          <p className="muted mb-6">Gunakan akun yang sudah terdaftar.</p>
          <form onSubmit={submit} className="grid gap-5">
            <div className="field">
              <label htmlFor="username">Username</label>
              <InputText
                id="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                maxLength={50}
              />
            </div>
            <div className="field">
              <label htmlFor="password">Kata sandi</label>
              <Password
                inputId="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                feedback={false}
                toggleMask
                autoComplete="current-password"
                required
                inputClassName="w-full"
                className="w-full"
              />
            </div>
            {error && <Message severity="error" text={error} />}
            <Button
              label="Masuk"
              icon="pi pi-arrow-right"
              iconPos="right"
              loading={busy}
              type="submit"
            />
          </form>
        </div>
      </section>
    </main>
  );
}
