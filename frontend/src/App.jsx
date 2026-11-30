import { useEffect } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { roleHome, useRoute } from './lib/routes.js';
import { AccessDenied, LoginRequired } from './components/common.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { Landing } from './pages/LandingPage.jsx';
import { AdminDashboard } from './pages/AdminDashboard.jsx';
import { InstructorDashboard } from './pages/InstructorDashboard.jsx';
import { StudentDashboard } from './pages/StudentDashboard.jsx';

export default function App() {
  const route = useRoute();
  const { session, setSession, notify, logout, toast } = useAuth();

  useEffect(() => {
    if (session && (route === '/login' || route === '/register')) {
      window.location.hash = roleHome(session.role);
    }
  }, [route, session]);

  let page;
  if (route === '/login') {
    page = <AuthPage mode="login" onSession={setSession} notify={notify} />;
  } else if (route === '/register') {
    page = <AuthPage mode="register" onSession={setSession} notify={notify} />;
  } else if (route.startsWith('/dashboard/')) {
    if (!session) page = <LoginRequired />;
    else if (route === '/dashboard/admin' && session.role === 'ADMIN') {
      page = <AdminDashboard session={session} notify={notify} onLogout={logout} />;
    } else if (route === '/dashboard/instructor' && ['INSTRUCTOR', 'ADMIN'].includes(session.role)) {
      page = <InstructorDashboard session={session} notify={notify} onLogout={logout} />;
    } else if (route === '/dashboard/student' && session.role === 'STUDENT') {
      page = <StudentDashboard session={session} notify={notify} onLogout={logout} />;
    } else page = <AccessDenied session={session} />;
  } else {
    page = <Landing session={session} notify={notify} />;
  }

  return <>{page}{toast && <div className="toast" role="status">{toast}</div>}</>;
}
