import { useState } from 'react';
import { API, Auth } from '../lib/api.js';
import { go, roleHome } from '../lib/routes.js';
import { Brand, ErrorBanner, Field } from '../components/common.jsx';

export function AuthPage({ mode, onSession, notify }) {
  const registering = mode === 'register';
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '', role: 'STUDENT' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (registering && form.password !== form.confirm) {
      setError('Password dan konfirmasi password tidak cocok.');
      return;
    }
    setBusy(true);
    try {
      if (registering) {
        await API.register({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role
        });
        notify('Akun berhasil dibuat. Silakan masuk.');
        go('/login');
      } else {
        const session = await API.login({ email: form.email.trim(), password: form.password });
        Auth.save(session);
        onSession(Auth.getSession());
        go(roleHome(session.role));
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page">
    <section className="auth-panel">
      <Brand />
      <span className="eyebrow">{registering ? 'Bergabung dengan LearnHub' : 'Senang melihatmu kembali'}</span>
      <h1>{registering ? 'Mulai perjalanan belajarmu.' : 'Masuk ke akunmu.'}</h1>
      <p className="muted">{registering ? 'Buat akun dan temukan kursus yang cocok.' : 'Lanjutkan belajar dari tempat terakhir.'}</p>
      {error && <ErrorBanner message={error} />}
      <form className="form-stack" onSubmit={submit}>
        {registering && <>
          <Field label="Nama lengkap"><input name="fullName" autoComplete="name" required value={form.fullName} onChange={update} /></Field>
          <Field label="Daftar sebagai"><select name="role" value={form.role} onChange={update}><option value="STUDENT">Student</option><option value="INSTRUCTOR">Instructor</option></select></Field>
        </>}
        <Field label="Email"><input name="email" type="email" autoComplete="email" required value={form.email} onChange={update} /></Field>
        <Field label="Password"><input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} minLength={8} required value={form.password} onChange={update} /></Field>
        {registering && <Field label="Konfirmasi password"><input name="confirm" type="password" autoComplete="new-password" minLength={8} required value={form.confirm} onChange={update} /></Field>}
        <button className="button button-primary full-width" disabled={busy}>{busy ? 'Memproses...' : registering ? 'Buat akun' : 'Masuk'}</button>
      </form>
      <div className="auth-switch">{registering ? 'Sudah punya akun?' : 'Belum punya akun?'} <a href={registering ? '#/login' : '#/register'}>{registering ? 'Masuk' : 'Daftar'}</a></div>
      <a className="back-link" href="#/">← Kembali ke beranda</a>
    </section>
    <aside className="auth-aside"><div className="aside-shape">L</div><h2>Belajar dengan cara yang lebih terarah.</h2><p>Temukan materi, ikuti progres, dan kembangkan kemampuanmu bersama LearnHub.</p></aside>
  </main>;
}
