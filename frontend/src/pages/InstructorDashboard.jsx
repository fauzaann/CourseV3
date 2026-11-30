import { useEffect, useState } from 'react';
import { API, unwrapPage } from '../lib/api.js';
import { CATEGORIES } from '../lib/categories.js';
import { formatDate } from '../lib/dates.js';
import { EmptyState, ErrorBanner, Field, Loading, Modal, SectionTitle, StatusBadge } from '../components/common.jsx';
import { NavButton, Shell } from '../layouts/DashboardLayout.jsx';

export function InstructorDashboard({ session, notify, onLogout }) {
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

export function CourseForm({ course, onClose, onSaved, notify }) {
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

export function ModuleManager({ course, onClose, notify }) {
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
