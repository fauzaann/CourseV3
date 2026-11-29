import { useEffect, useMemo, useState } from 'react';
import { API, Auth, unwrapPage } from './api.js';

const CATEGORIES = ['PROGRAMMING', 'DESIGN', 'BUSINESS', 'MARKETING', 'MUSIC', 'PHOTOGRAPHY', 'HEALTH', 'LANGUAGE'];

function useRoute() {
  const [route, setRoute] = useState(window.location.hash.slice(1) || '/');
  useEffect(() => {
    const update = () => setRoute(window.location.hash.slice(1) || '/');
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return route;
}

function go(path) {
  window.location.hash = path;
}

function roleHome(role) {
  if (role === 'ADMIN') return '/dashboard/admin';
  if (role === 'INSTRUCTOR') return '/dashboard/instructor';
  return '/dashboard/student';
}

function App() {
  const route = useRoute();
  const [session, setSession] = useState(Auth.getSession());
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (session && (route === '/login' || route === '/register')) go(roleHome(session.role));
  }, [route, session]);

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 3500);
  }

  function logout() {
    Auth.clear();
    setSession(null);
    go('/');
  }

  const page = (() => {
    if (route === '/login') {
      return <AuthPage mode="login" onSession={setSession} notify={notify} />;
    }
    if (route === '/register') {
      return <AuthPage mode="register" onSession={setSession} notify={notify} />;
    }
    if (route.startsWith('/dashboard/')) {
      if (!session) return <LoginRequired />;
      if (route === '/dashboard/admin' && session.role === 'ADMIN') {
        return <AdminDashboard session={session} notify={notify} onLogout={logout} />;
      }
      if (route === '/dashboard/instructor' && ['INSTRUCTOR', 'ADMIN'].includes(session.role)) {
        return <InstructorDashboard session={session} notify={notify} onLogout={logout} />;
      }
      if (route === '/dashboard/student' && session.role === 'STUDENT') {
        return <StudentDashboard session={session} notify={notify} onLogout={logout} />;
      }
      return <AccessDenied session={session} />;
    }
    return <Landing session={session} notify={notify} />;
  })();

  return (
    <>
      {page}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

function Brand({ light = false }) {
  return <a className={`brand ${light ? 'brand-light' : ''}`} href="#/"><span className="brand-mark">L</span>LearnHub</a>;
}

function Landing({ session, notify }) {
  const [courses, setCourses] = useState([]);
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('');
  const [busy, setBusy] = useState(true);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  async function loadCourses() {
    setBusy(true);
    setError('');
    try {
      const result = keyword.trim()
        ? await API.searchCourses(keyword.trim(), { size: 50 })
        : category
          ? await API.filterCourses({ category, size: 50 })
          : await API.getCourses({ size: 50 });
      setCourses(unwrapPage(result));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { loadCourses(); }, [category]);
  async function showCourse(id) {
    try {
      setSelected(await API.getCourse(id));
    } catch (e) {
      notify(e.message);
    }
  }

  async function enroll(courseId) {
    if (!session) {
      go('/login');
      return;
    }
    try {
      await API.enroll(courseId);
      notify('Berhasil mendaftar kursus.');
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <div className="landing">
      <header className="topbar">
        <Brand />
        <nav className="top-links">
          <a href="#courses">Kursus</a>
          <a href="#categories">Kategori</a>
          {session
            ? <a className="button button-primary" href={`#${roleHome(session.role)}`}>Dashboard</a>
            : <><a href="#/login">Masuk</a><a className="button button-primary" href="#/register">Mulai Belajar</a></>}
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Belajar sesuai ritmemu</span>
          <h1>Tingkatkan skill,<br /><span>capai tujuanmu.</span></h1>
          <p>Pelajari keterampilan baru dari instruktur berpengalaman dengan materi yang bisa kamu akses kapan saja.</p>
          <form className="search-bar" onSubmit={(event) => { event.preventDefault(); loadCourses(); }}>
            <input aria-label="Cari kursus" value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="Cari kursus atau topik..." />
            <button className="button button-primary">Cari kursus</button>
          </form>
          <div className="hero-note">Kursus online untuk langkah berikutnya dalam kariermu.</div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          <div className="hero-card"><span>✦</span><strong>Belajar hal baru</strong><small>sedikit demi sedikit, setiap hari</small></div>
        </div>
      </section>

      <section id="categories" className="section container">
        <div className="section-heading"><div><span className="eyebrow">Jelajahi</span><h2>Kursus pilihan</h2></div>
          <select aria-label="Filter kategori" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Semua kategori</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        {error && <ErrorBanner message={error} />}
        {busy ? <Loading /> : error ? null : courses.length
          ? <div id="courses" className="course-grid">{courses.map((course) =>
            <CourseCard key={course.id} course={course} onOpen={showCourse} onEnroll={enroll} />)}</div>
          : <EmptyState title="Belum ada kursus" text="Coba ubah pencarian atau filter kategori." />}
      </section>

      <footer className="footer"><Brand /><span>Belajar hari ini, berkembang setiap hari.</span></footer>
      {selected && <CourseModal course={selected} onClose={() => setSelected(null)} onEnroll={enroll} />}
    </div>
  );
}

function CourseCard({ course, onOpen, onEnroll, compact = false }) {
  return (
    <article className={`course-card ${compact ? 'course-card-compact' : ''}`}>
      <div className="course-art"><span>{course.category || 'LEARN'}</span><b>✳</b></div>
      <div className="course-card-body">
        <div className="course-meta"><span>{course.level || 'Semua level'}</span><span>★ {course.rating || 'Baru'}</span></div>
        <h3>{course.title}</h3>
        <p className="muted">{course.instructorName || 'Instruktur LearnHub'}</p>
        {!compact && <div className="course-card-foot">
          <strong>{Number(course.price) ? `Rp ${Number(course.price).toLocaleString('id-ID')}` : 'Gratis'}</strong>
          <button className="text-button" onClick={() => onOpen(course.id)}>Detail →</button>
        </div>}
        {compact && <button className="button button-primary button-small" onClick={() => onOpen(course.id)}>Buka kursus</button>}
        {!compact && <button className="button button-outline button-small full-width" onClick={() => onEnroll(course.id)}>Daftar kursus</button>}
      </div>
    </article>
  );
}

function CourseModal({ course, onClose, onEnroll }) {
  return <Modal title={course.title} onClose={onClose}>
    <p>{course.description || 'Belum ada deskripsi untuk kursus ini.'}</p>
    <div className="detail-meta"><span>Pengajar: {course.instructorName || 'LearnHub'}</span><span>{course.level || 'Semua level'}</span></div>
    <p><strong>{Number(course.price) ? `Rp ${Number(course.price).toLocaleString('id-ID')}` : 'Gratis'}</strong></p>
    <button className="button button-primary full-width" onClick={() => onEnroll(course.id)}>Daftar sekarang</button>
  </Modal>;
}

function AuthPage({ mode, onSession, notify }) {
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

function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function Shell({ session, title, nav, children, onLogout }) {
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

function NavButton({ active, children, onClick }) {
  return <button className={`nav-button ${active ? 'active' : ''}`} onClick={onClick}>{children}</button>;
}

function StudentDashboard({ session, notify, onLogout }) {
  const [tab, setTab] = useState('overview');
  const [enrollments, setEnrollments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      const [mine, published] = await Promise.all([API.getMyEnrollments(), API.getCourses({ size: 50 })]);
      setEnrollments(unwrapPage(mine));
      setCourses(unwrapPage(published));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => { load(); }, []);
  const enrolledIds = useMemo(() => new Set(enrollments.map((item) => item.courseId)), [enrollments]);

  async function openCourse(id) {
    try {
      setSelectedCourse(await API.getCourse(id));
    } catch (e) { notify(e.message); }
  }
  async function enroll(id) {
    try {
      await API.enroll(id);
      notify('Berhasil mendaftar kursus.');
      await load();
    } catch (e) { notify(e.message); }
  }

  return <Shell session={session} title="Dashboard student" nav={<>
    <NavButton active={tab === 'overview'} onClick={() => setTab('overview')}>Ringkasan</NavButton>
    <NavButton active={tab === 'learning'} onClick={() => setTab('learning')}>Kursus saya</NavButton>
    <NavButton active={tab === 'explore'} onClick={() => setTab('explore')}>Jelajahi kursus</NavButton>
  </>} onLogout={onLogout}>
    {error && <ErrorBanner message={error} />}
    {tab === 'overview' && <>
      <Welcome name={session.fullName} text="Lanjutkan progres belajarmu hari ini." />
      <div className="stat-grid"><Stat label="Kursus diikuti" value={enrollments.length} /><Stat label="Kursus selesai" value={enrollments.filter((item) => item.status === 'COMPLETED').length} /><Stat label="Rata-rata progres" value={`${enrollments.length ? Math.round(enrollments.reduce((sum, item) => sum + (item.progressPercent || 0), 0) / enrollments.length) : 0}%`} /></div>
      <SectionTitle title="Lanjutkan belajar" />
      {enrollments.length ? <div className="course-grid">{enrollments.slice(0, 3).map((item) => <EnrollmentCard key={item.id} enrollment={item} onOpen={openCourse} />)}</div> : <EmptyState title="Belum ada kursus" text="Jelajahi katalog dan daftar ke kursus pertamamu." action={() => setTab('explore')} actionLabel="Jelajahi kursus" />}
    </>}
    {tab === 'learning' && <>
      <SectionTitle title="Kursus saya" />
      {enrollments.length ? <div className="course-grid">{enrollments.map((item) => <EnrollmentCard key={item.id} enrollment={item} onOpen={openCourse} />)}</div> : <EmptyState title="Belum terdaftar" text="Pilih kursus dari katalog untuk mulai belajar." />}
    </>}
    {tab === 'explore' && <>
      <SectionTitle title="Temukan kursus" />
      <div className="course-grid">{courses.filter((item) => !enrolledIds.has(item.id)).map((course) => <CourseCard key={course.id} course={course} onOpen={openCourse} onEnroll={enroll} />)}</div>
      {!courses.filter((item) => !enrolledIds.has(item.id)).length && <EmptyState title="Kamu sudah mengikuti semua kursus" text="Cek kembali nanti untuk kursus baru." />}
    </>}
    {selectedCourse && <LearningModal course={selectedCourse} onClose={() => setSelectedCourse(null)} onChanged={load} notify={notify} />}
  </Shell>;
}

function EnrollmentCard({ enrollment, onOpen }) {
  return <article className="enrollment-card">
    <div className="course-art"><span>LEARNHUB</span><b>✳</b></div>
    <div className="course-card-body"><h3>{enrollment.courseTitle}</h3>
      <div className="progress-track"><span style={{ width: `${enrollment.progressPercent || 0}%` }} /></div>
      <div className="progress-label"><span>Progres belajar</span><strong>{enrollment.progressPercent || 0}%</strong></div>
      <button className="button button-primary button-small" onClick={() => onOpen(enrollment.courseId)}>Lanjutkan</button>
    </div>
  </article>;
}

function LearningModal({ course, onClose, onChanged, notify }) {
  const [activeLesson, setActiveLesson] = useState(null);
  const [busy, setBusy] = useState(false);
  const lessons = (course.modules || []).flatMap((module) => module.lessons || []);

  async function selectLesson(lesson) {
    try {
      setActiveLesson(await API.getLesson(course.id, lesson.id));
    } catch (e) { notify(e.message); }
  }
  async function completeLesson() {
    if (!activeLesson) return;
    setBusy(true);
    try {
      await API.completeLesson(course.id, activeLesson.id);
      notify('Materi ditandai selesai.');
      setActiveLesson({ ...activeLesson, completed: true });
      await onChanged();
    } catch (e) { notify(e.message); }
    finally { setBusy(false); }
  }

  return <Modal title={course.title} onClose={onClose} wide>
    <div className="learning-layout">
      <div className="lesson-list">
        {course.modules?.map((module) => <div key={module.id}>
          <h4>{module.title}</h4>
          {(module.lessons || []).map((lesson) => <button key={lesson.id} className={`lesson-link ${activeLesson?.id === lesson.id ? 'selected' : ''}`} onClick={() => selectLesson(lesson)}>{lesson.title}</button>)}
        </div>)}
        {!lessons.length && <p className="muted">Materi kursus belum ditambahkan.</p>}
      </div>
      <div className="lesson-content">
        {activeLesson ? <>
          <span className="eyebrow">Materi kursus</span><h3>{activeLesson.title}</h3>
          {activeLesson.videoUrl && <p><a href={activeLesson.videoUrl} target="_blank" rel="noreferrer">Buka video materi ↗</a></p>}
          {activeLesson.fileUrl && <p><a href={activeLesson.fileUrl} target="_blank" rel="noreferrer">Unduh materi ↗</a></p>}
          <p className="lesson-text">{activeLesson.content || 'Materi ini belum memiliki konten teks.'}</p>
          <button className="button button-primary" disabled={busy || activeLesson.completed} onClick={completeLesson}>{activeLesson.completed ? 'Materi selesai' : busy ? 'Menyimpan...' : 'Tandai selesai'}</button>
        </> : <EmptyState title="Pilih materi" text="Pilih lesson dari daftar untuk mulai belajar." />}
      </div>
    </div>
  </Modal>;
}

function InstructorDashboard({ session, notify, onLogout }) {
  const [tab, setTab] = useState('courses');
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);

  async function load() {
    setError('');
    try {
      const [mine, enrolled] = await Promise.all([API.getMyCourses(), API.getInstructorEnrollments()]);
      setCourses(unwrapPage(mine));
      setEnrollments(unwrapPage(enrolled));
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  async function removeCourse(course) {
    if (!window.confirm(`Hapus kursus "${course.title}"?`)) return;
    try { await API.deleteCourse(course.id); notify('Kursus dihapus.'); await load(); }
    catch (e) { notify(e.message); }
  }

  return <Shell session={session} title="Dashboard instructor" nav={<>
    <NavButton active={tab === 'courses'} onClick={() => setTab('courses')}>Kursus saya</NavButton>
    <NavButton active={tab === 'students'} onClick={() => setTab('students')}>Student</NavButton>
  </>} onLogout={onLogout}>
    {error && <ErrorBanner message={error} />}
    {tab === 'courses' && <>
      <div className="section-heading"><SectionTitle title="Kursus yang kamu kelola" /><button className="button button-primary" onClick={() => setEditing({})}>+ Buat kursus</button></div>
      {courses.length ? <div className="table-card"><table><thead><tr><th>Kursus</th><th>Status</th><th>Peserta</th><th>Aksi</th></tr></thead><tbody>{courses.map((course) => <tr key={course.id}><td><strong>{course.title}</strong><small>{course.category || 'Tanpa kategori'}</small></td><td><StatusBadge value={course.status} /></td><td>{course.totalStudents || 0}</td><td className="actions"><button className="text-button" onClick={() => setEditing(course)}>Edit</button><button className="text-button" onClick={() => setSelected(course)}>Modul</button><button className="danger-link" onClick={() => removeCourse(course)}>Hapus</button></td></tr>)}</tbody></table></div> : <EmptyState title="Belum ada kursus" text="Buat kursus pertama untuk mulai mengajar." />}
    </>}
    {tab === 'students' && <>
      <SectionTitle title="Student terdaftar" />
      {enrollments.length ? <div className="table-card"><table><thead><tr><th>Kursus</th><th>Progres</th><th>Status</th><th>Tanggal daftar</th></tr></thead><tbody>{enrollments.map((item) => <tr key={item.id}><td>{item.courseTitle}</td><td>{item.progressPercent || 0}%</td><td><StatusBadge value={item.status} /></td><td>{formatDate(item.enrolledAt)}</td></tr>)}</tbody></table></div> : <EmptyState title="Belum ada student" text="Data pendaftaran student akan muncul di sini." />}
    </>}
    {editing && <CourseForm course={editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await load(); }} notify={notify} />}
    {selected && <ModuleManager course={selected} onClose={() => setSelected(null)} notify={notify} />}
  </Shell>;
}

function CourseForm({ course, onClose, onSaved, notify }) {
  const [form, setForm] = useState({
    title: course.title || '', description: course.description || '',
    price: course.price || 0, category: course.category || '',
    level: course.level || 'BEGINNER', status: course.status || 'DRAFT'
  });
  const [busy, setBusy] = useState(false);
  function change(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price) || 0,
        category: form.category || undefined,
        level: form.level || undefined
      };
      if (course.id) await API.updateCourse(course.id, payload);
      else {
        const { status, ...createRequest } = payload;
        await API.createCourse(createRequest);
      }
      notify(course.id ? 'Kursus diperbarui.' : 'Kursus dibuat.');
      await onSaved();
    } catch (e) { notify(e.message); }
    finally { setBusy(false); }
  }
  return <Modal title={course.id ? 'Edit kursus' : 'Buat kursus'} onClose={onClose}>
    <form className="form-stack" onSubmit={submit}>
      <Field label="Judul kursus"><input name="title" value={form.title} onChange={change} required /></Field>
      <Field label="Deskripsi"><textarea name="description" rows="4" value={form.description} onChange={change} /></Field>
      <div className="form-row">
        <Field label="Kategori"><select name="category" value={form.category} onChange={change}><option value="">Pilih kategori</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></Field>
        <Field label="Level"><select name="level" value={form.level} onChange={change}><option>BEGINNER</option><option>INTERMEDIATE</option><option>ADVANCE</option></select></Field>
      </div>
      <div className="form-row">
        <Field label="Harga (Rp)"><input name="price" type="number" min="0" value={form.price} onChange={change} /></Field>
        <Field label="Status"><select name="status" value={form.status} onChange={change} disabled={!course.id}><option>DRAFT</option><option>PUBLISHED</option><option>ARCHIVED</option></select></Field>
      </div>
      {!course.id && <p className="form-note">Kursus baru akan dibuat sebagai draft. Ubah status setelah kursus dibuat.</p>}
      <button className="button button-primary full-width" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan kursus'}</button>
    </form>
  </Modal>;
}

function ModuleManager({ course, onClose, notify }) {
  const [modules, setModules] = useState(course.modules || []);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    API.getCourse(course.id)
      .then((details) => { if (active) setModules(details.modules || []); })
      .catch((error) => notify(error.message))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [course.id]);

  async function addModule(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const created = await API.addModule(course.id, { title, orderIndex: modules.length + 1 });
      setModules((current) => [...current, created]);
      setTitle('');
      notify('Modul ditambahkan.');
    } catch (e) { notify(e.message); }
    finally { setBusy(false); }
  }
  return <Modal title={`Modul — ${course.title}`} onClose={onClose}>
    <div className="module-list">{loading ? <Loading /> : modules.map((module) => <div className="module-item" key={module.id}><strong>{module.title}</strong><small>{module.lessons?.length || 0} materi</small></div>)}</div>
    <p className="muted">Pengelolaan lesson belum tersedia di API backend.</p>
    <form className="inline-form" onSubmit={addModule}><input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Nama modul baru" required /><button className="button button-primary" disabled={busy}>Tambah</button></form>
  </Modal>;
}

function AdminDashboard({ session, notify, onLogout }) {
  const [tab, setTab] = useState('overview');
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [error, setError] = useState('');

  async function load() {
    setError('');
    const results = await Promise.allSettled([API.getAllUsers(), API.getCourses({ size: 50 }), API.getAllEnrollments()]);
    setUsers(results[0].status === 'fulfilled' ? unwrapPage(results[0].value) : []);
    setCourses(results[1].status === 'fulfilled' ? unwrapPage(results[1].value) : []);
    setEnrollments(results[2].status === 'fulfilled' ? unwrapPage(results[2].value) : []);
    const failed = results.find((result) => result.status === 'rejected');
    if (failed) setError(failed.reason.message);
  }
  useEffect(() => { load(); }, []);

  async function changeRole(user, role) {
    try { await API.updateUserRole(user.id, role); notify('Role pengguna diperbarui.'); await load(); }
    catch (e) { notify(e.message); }
  }
  async function removeUser(user) {
    if (!window.confirm(`Hapus pengguna ${user.fullName}?`)) return;
    try { await API.deleteUser(user.id); notify('Pengguna dihapus.'); await load(); }
    catch (e) { notify(e.message); }
  }

  return <Shell session={session} title="Dashboard admin" nav={<>
    <NavButton active={tab === 'overview'} onClick={() => setTab('overview')}>Ringkasan</NavButton>
    <NavButton active={tab === 'users'} onClick={() => setTab('users')}>Pengguna</NavButton>
    <NavButton active={tab === 'courses'} onClick={() => setTab('courses')}>Kursus publik</NavButton>
    <NavButton active={tab === 'enrollments'} onClick={() => setTab('enrollments')}>Enrollment</NavButton>
  </>} onLogout={onLogout}>
    {error && <ErrorBanner message={error} />}
    {tab === 'overview' && <>
      <Welcome name={session.fullName} text="Pantau aktivitas LearnHub." />
      <div className="stat-grid"><Stat label="Pengguna" value={users.length} /><Stat label="Kursus publik" value={courses.length} /><Stat label="Enrollment" value={enrollments.length} /><Stat label="Instructor" value={users.filter((user) => user.role === 'INSTRUCTOR').length} /></div>
      <p className="muted">Daftar kursus di halaman ini hanya mencakup kursus yang dipublikasikan.</p>
    </>}
    {tab === 'users' && <>
      <SectionTitle title="Kelola pengguna" />
      <div className="table-card"><table><thead><tr><th>Nama</th><th>Email</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td><strong>{user.fullName}</strong></td><td>{user.email}</td><td><select value={user.role} onChange={(event) => changeRole(user, event.target.value)} aria-label={`Role ${user.fullName}`}><option>STUDENT</option><option>INSTRUCTOR</option><option>ADMIN</option></select></td><td><StatusBadge value={user.enabled ? 'ACTIVE' : 'DISABLED'} /></td><td><button className="danger-link" onClick={() => removeUser(user)}>Hapus</button></td></tr>)}</tbody></table></div>
    </>}
    {tab === 'courses' && <>
      <SectionTitle title="Kursus publik" />
      {courses.length ? <div className="course-grid">{courses.map((course) => <article key={course.id} className="course-card"><div className="course-card-body"><div className="course-meta"><StatusBadge value={course.status || 'PUBLISHED'} /></div><h3>{course.title}</h3><p className="muted">{course.instructorName}</p><small>{course.totalStudents || 0} student</small></div></article>)}</div> : <EmptyState title="Belum ada kursus publik" text="Kursus yang dipublikasikan akan tampil di sini." />}
    </>}
    {tab === 'enrollments' && <>
      <SectionTitle title="Semua enrollment" />
      <div className="table-card"><table><thead><tr><th>Kursus</th><th>Progres</th><th>Status</th><th>Tanggal daftar</th></tr></thead><tbody>{enrollments.map((item) => <tr key={item.id}><td>{item.courseTitle}</td><td>{item.progressPercent || 0}%</td><td><StatusBadge value={item.status} /></td><td>{formatDate(item.enrolledAt)}</td></tr>)}</tbody></table></div>
    </>}
  </Shell>;
}

function Welcome({ name, text }) {
  return <section className="welcome"><span className="eyebrow">Selamat datang</span><h2>Hai, {name?.split(' ')[0] || 'Learner'} 👋</h2><p>{text}</p></section>;
}

function Stat({ label, value }) {
  return <div className="stat-card"><span>{label}</span><strong>{value}</strong></div>;
}

function SectionTitle({ title }) {
  return <div className="section-title"><h2>{title}</h2></div>;
}

function StatusBadge({ value }) {
  const cls = value === 'COMPLETED' || value === 'PUBLISHED' || value === 'ACTIVE' ? 'success' : value === 'DRAFT' ? 'warning' : 'neutral';
  return <span className={`status-badge ${cls}`}>{value || '—'}</span>;
}

function ErrorBanner({ message }) {
  return <div className="error-banner" role="alert">{message}</div>;
}

function EmptyState({ title, text, action, actionLabel }) {
  return <div className="empty-state"><div className="empty-icon">✳</div><h3>{title}</h3><p>{text}</p>{action && <button className="button button-primary" onClick={action}>{actionLabel}</button>}</div>;
}

function Loading() {
  return <div className="loading-state"><span className="spinner" />Memuat data...</div>;
}

function Modal({ title, onClose, children, wide = false }) {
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

function LoginRequired() {
  return <div className="center-page"><Brand /><h1>Masuk untuk melanjutkan</h1><p className="muted">Dashboard memerlukan akun LearnHub.</p><a className="button button-primary" href="#/login">Masuk</a></div>;
}

function AccessDenied({ session }) {
  return <div className="center-page"><Brand /><h1>Halaman tidak tersedia</h1><p className="muted">Akun {session.role} tidak memiliki akses ke dashboard ini.</p><a className="button button-primary" href={`#${roleHome(session.role)}`}>Ke dashboard saya</a></div>;
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
}

export default App;
