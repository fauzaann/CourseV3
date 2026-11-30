import { useEffect, useState } from 'react';
import { API } from '../lib/api.js';
import { EmptyState, Modal } from './common.jsx';

export function CourseCard({ course, onOpen, onEnroll, compact = false }) {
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

export function CourseModal({ course, onClose, onEnroll }) {
  return <Modal title={course.title} onClose={onClose}>
    <p>{course.description || 'Belum ada deskripsi untuk kursus ini.'}</p>
    <div className="detail-meta"><span>Pengajar: {course.instructorName || 'LearnHub'}</span><span>{course.level || 'Semua level'}</span></div>
    <p><strong>{Number(course.price) ? `Rp ${Number(course.price).toLocaleString('id-ID')}` : 'Gratis'}</strong></p>
    <button className="button button-primary full-width" onClick={() => onEnroll(course.id)}>Daftar sekarang</button>
  </Modal>;
}

export function EnrollmentCard({ enrollment, onOpen }) {
  return <article className="enrollment-card">
    <div className="course-art"><span>LEARNHUB</span><b>✳</b></div>
    <div className="course-card-body"><h3>{enrollment.courseTitle}</h3>
      <div className="progress-track"><span style={{ width: `${enrollment.progressPercent || 0}%` }} /></div>
      <div className="progress-label"><span>Progres belajar</span><strong>{enrollment.progressPercent || 0}%</strong></div>
      <button className="button button-primary button-small" onClick={() => onOpen(enrollment.courseId)}>Lanjutkan</button>
    </div>
  </article>;
}

export function LearningModal({ course, onClose, onChanged, notify }) {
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
