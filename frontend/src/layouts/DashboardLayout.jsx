import { Brand } from '../components/common.jsx';

export function Shell({ session, title, nav, children, onLogout }) {
  return <div className="app-shell">
    <aside className="sidebar">
      <Brand light />
      <div className="sidebar-user"><div className="avatar">{(session.fullName || 'U')[0].toUpperCase()}</div><div><strong>{session.fullName}</strong><small>{session.role}</small></div></div>
      <nav className="side-nav">{nav}</nav>
      <a href="#/" className="side-home">← Beranda LearnHub</a>
    </aside>
    <main className="dashboard-main">
      <header className="dashboard-header"><div><span className="eyebrow">LearnHub / {session.role}</span><h1>{title}</h1></div><div className="header-actions"><a className="button button-outline button-small" href="#/">Lihat katalog</a><button className="button button-outline button-small" onClick={onLogout}>Keluar</button></div></header>
      <div className="dashboard-content">{children}</div>
    </main>
  </div>;
}

export function NavButton({ active, children, onClick }) {
  return <button className={`nav-button ${active ? 'active' : ''}`} onClick={onClick}>{children}</button>;
}
