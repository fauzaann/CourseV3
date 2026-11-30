import { useEffect, useMemo, useState } from 'react';
import { API, unwrapPage } from '../lib/api.js';
import { EmptyState, ErrorBanner, SectionTitle, Stat, Welcome } from '../components/common.jsx';
import { CourseCard, EnrollmentCard, LearningModal } from '../components/CourseComponents.jsx';
import { NavButton, Shell } from '../layouts/DashboardLayout.jsx';

export function StudentDashboard({ session, notify, onLogout }) {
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
