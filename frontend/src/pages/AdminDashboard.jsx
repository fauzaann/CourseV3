import { useEffect, useState } from 'react';
import { API, unwrapPage } from '../lib/api.js';
import { formatDate } from '../lib/dates.js';
import { EmptyState, ErrorBanner, SectionTitle, Stat, StatusBadge, Welcome } from '../components/common.jsx';
import { NavButton, Shell } from '../layouts/DashboardLayout.jsx';

export function AdminDashboard({ session, notify, onLogout }) {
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
