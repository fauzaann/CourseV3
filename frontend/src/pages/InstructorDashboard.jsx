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
  const [addingModule, setAddingModule] = useState(false);
  const [savingLesson, setSavingLesson] = useState(false);
  const [reorderingModuleId, setReorderingModuleId] = useState(null);
  const [lessonEditor, setLessonEditor] = useState(null);
  const [loading, setLoading] = useState(true);

  async function reloadModules() {
    const details = await API.getCourse(course.id);
    const updatedModules = details.modules || [];
    setModules(updatedModules);
    return updatedModules;
  }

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
    setAddingModule(true);
    try {
      const created = await API.addModule(course.id, { title, orderIndex: modules.length + 1 });
      setModules((current) => [...current, created]);
      setTitle('');
      notify('Modul ditambahkan.');
    } catch (e) { notify(e.message); }
    finally { setAddingModule(false); }
  }

  async function saveLesson(data) {
    const { module, lesson } = lessonEditor;
    setSavingLesson(true);
    try {
      const currentModule = modules.find((item) => item.id === module.id);
      const orderIndex = lesson?.orderIndex || (currentModule?.lessons?.length || 0) + 1;
      if (lesson) {
        await API.updateLesson(lesson.id, { ...data, orderIndex });
        notify('Materi diperbarui.');
      } else {
        await API.addLesson(module.id, { ...data, orderIndex });
        notify('Materi ditambahkan.');
      }
      setLessonEditor(null);
      await reloadModules();
    } catch (e) { notify(e.message); }
    finally { setSavingLesson(false); }
  }

  async function moveLesson(module, lessonIndex, offset) {
    const lessons = [...(module.lessons || [])]
      .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
    const targetIndex = lessonIndex + offset;
    if (targetIndex < 0 || targetIndex >= lessons.length) return;
    [lessons[lessonIndex], lessons[targetIndex]] = [lessons[targetIndex], lessons[lessonIndex]];

    setReorderingModuleId(module.id);
    try {
      const updatedModule = await API.reorderLessons(module.id, lessons.map((lesson) => lesson.id));
      setModules((current) => current.map((item) =>
        item.id === updatedModule.id ? updatedModule : item
      ));
      notify('Urutan materi diperbarui.');
    } catch (e) { notify(e.message); }
    finally { setReorderingModuleId(null); }
  }

  async function deleteLesson(lesson) {
    if (!window.confirm(`Hapus materi "${lesson.title}"? Progres materi ini juga akan dihapus.`)) return;
    try {
      await API.deleteLesson(lesson.id);
      notify('Materi dihapus.');
      await reloadModules();
    } catch (e) { notify(e.message); }
  }

  return <Modal title={`Modul — ${course.title}`} onClose={onClose}>
    {lessonEditor ? (
      <LessonEditor
        key={`${lessonEditor.module.id}-${lessonEditor.lesson?.id || 'new'}`}
        lesson={lessonEditor.lesson}
        busy={savingLesson}
        onCancel={() => setLessonEditor(null)}
        onSave={saveLesson}
      />
    ) : (
      <>
        <div className="module-list">
          {loading ? <Loading /> : modules.length ? modules.map((module) => {
            const lessons = [...(module.lessons || [])]
              .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
            const reordering = reorderingModuleId === module.id;
            return <section className="module-section" key={module.id}>
              <header className="module-section-heading">
                <div><strong>{module.title}</strong><small>{lessons.length} materi</small></div>
                <button
                  className="button button-outline button-small"
                  onClick={() => setLessonEditor({ module, lesson: null })}
                >
                  + Tambah materi
                </button>
              </header>
              {lessons.length ? <div className="managed-lesson-list">
                {lessons.map((lesson, index) => <article className="managed-lesson" key={lesson.id}>
                  <span className="managed-lesson-order">{index + 1}</span>
                  <div className="managed-lesson-info">
                    <strong>{lesson.title}</strong>
                    <small>{lesson.type || 'ARTICLE'}{lesson.durationMinutes ? ` · ${lesson.durationMinutes} menit` : ''}</small>
                  </div>
                  <div className="managed-lesson-actions">
                    <button className="text-button" disabled={reordering || index === 0} aria-label={`Pindahkan ${lesson.title} ke atas`} onClick={() => moveLesson(module, index, -1)}>↑</button>
                    <button className="text-button" disabled={reordering || index === lessons.length - 1} aria-label={`Pindahkan ${lesson.title} ke bawah`} onClick={() => moveLesson(module, index, 1)}>↓</button>
                    <button className="text-button" onClick={() => setLessonEditor({ module, lesson })}>Edit</button>
                    <button className="danger-link" onClick={() => deleteLesson(lesson)}>Hapus</button>
                  </div>
                </article>)}
              </div> : <p className="muted module-empty">Belum ada materi di modul ini.</p>}
            </section>;
          }) : <p className="muted">Belum ada modul. Tambahkan modul untuk mulai mengelola materi.</p>}
        </div>
        <form className="inline-form" onSubmit={addModule}>
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Nama modul baru" required />
          <button className="button button-primary" disabled={addingModule}>{addingModule ? 'Menambahkan...' : 'Tambah modul'}</button>
        </form>
      </>
    )}
  </Modal>;
}

function LessonEditor({ lesson, busy, onCancel, onSave }) {
  const [form, setForm] = useState({
    title: lesson?.title || '',
    type: lesson?.type || 'ARTICLE',
    content: lesson?.content || '',
    videoUrl: lesson?.videoUrl || '',
    fileUrl: lesson?.fileUrl || '',
    durationMinutes: lesson?.durationMinutes || ''
  });

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function submit(event) {
    event.preventDefault();
    onSave({
      ...form,
      videoUrl: form.videoUrl.trim() || null,
      fileUrl: form.fileUrl.trim() || null,
      durationMinutes: form.durationMinutes === '' ? null : Number(form.durationMinutes)
    });
  }

  return <section className="lesson-editor">
    <h3>{lesson ? 'Edit materi' : 'Tambah materi'}</h3>
    <form className="form-stack" onSubmit={submit}>
      <Field label="Judul materi">
        <input name="title" value={form.title} onChange={update} required />
      </Field>
      <div className="form-row">
        <Field label="Tipe materi">
          <select name="type" value={form.type} onChange={update}>
            <option value="ARTICLE">Artikel</option>
            <option value="VIDEO">Video</option>
            <option value="FILE">File</option>
          </select>
        </Field>
        <Field label="Durasi (menit)">
          <input name="durationMinutes" type="number" min="0" value={form.durationMinutes} onChange={update} />
        </Field>
      </div>
      <Field label="Konten">
        <textarea name="content" rows="5" value={form.content} onChange={update} />
      </Field>
      <Field label="URL video">
        <input name="videoUrl" type="url" value={form.videoUrl} onChange={update} />
      </Field>
      <Field label="URL file">
        <input name="fileUrl" type="url" value={form.fileUrl} onChange={update} />
      </Field>
      <div className="header-actions">
        <button type="button" className="button button-outline" onClick={onCancel}>Batal</button>
        <button className="button button-primary" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan materi'}</button>
      </div>
    </form>
  </section>;
}
