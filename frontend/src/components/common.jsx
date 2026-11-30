import { useEffect } from 'react';
import { roleHome } from '../lib/routes.js';

export function Brand({ light = false }) {
  return <a className={`brand ${light ? 'brand-light' : ''}`} href="#/"><span className="brand-mark">L</span>LearnHub</a>;
}

export function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Welcome({ name, text }) {
  return <section className="welcome"><span className="eyebrow">Selamat datang</span><h2>Hai, {name?.split(' ')[0] || 'Learner'} 👋</h2><p>{text}</p></section>;
}

export function Stat({ label, value }) {
  return <div className="stat-card"><span>{label}</span><strong>{value}</strong></div>;
}

export function SectionTitle({ title }) {
  return <div className="section-title"><h2>{title}</h2></div>;
}

export function StatusBadge({ value }) {
  const cls = value === 'COMPLETED' || value === 'PUBLISHED' || value === 'ACTIVE' ? 'success' : value === 'DRAFT' ? 'warning' : 'neutral';
  return <span className={`status-badge ${cls}`}>{value || '—'}</span>;
}

export function ErrorBanner({ message }) {
  return <div className="error-banner" role="alert">{message}</div>;
}

export function EmptyState({ title, text, action, actionLabel }) {
  return <div className="empty-state"><div className="empty-icon">✳</div><h3>{title}</h3><p>{text}</p>{action && <button className="button button-primary" onClick={action}>{actionLabel}</button>}</div>;
}

export function Loading() {
  return <div className="loading-state"><span className="spinner" />Memuat data...</div>;
}

export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    function onKey(event) { if (event.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <header className="modal-header"><h2>{title}</h2><button className="close-button" onClick={onClose} aria-label="Tutup">×</button></header>
      <div className="modal-body">{children}</div>
    </section>
  </div>;
}

export function LoginRequired() {
  return <div className="center-page"><Brand /><h1>Masuk untuk melanjutkan</h1><p className="muted">Dashboard memerlukan akun LearnHub.</p><a className="button button-primary" href="#/login">Masuk</a></div>;
}

export function AccessDenied({ session }) {
  return <div className="center-page"><Brand /><h1>Halaman tidak tersedia</h1><p className="muted">Akun {session.role} tidak memiliki akses ke dashboard ini.</p><a className="button button-primary" href={`#${roleHome(session.role)}`}>Ke dashboard saya</a></div>;
}
