import { useEffect, useState } from 'react';
import { API, unwrapPage } from '../lib/api.js';
import { CATEGORIES } from '../lib/categories.js';
import { go, roleHome } from '../lib/routes.js';
import { Brand, EmptyState, ErrorBanner, Loading } from '../components/common.jsx';
import { CourseCard, CourseModal } from '../components/CourseComponents.jsx';

export function Landing({ session, notify }) {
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
