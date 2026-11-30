import { createContext, useContext, useState } from 'react';
import { Auth } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(Auth.getSession());
  const [toast, setToast] = useState('');

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 3500);
  }

  function logout() {
    Auth.clear();
    setSession(null);
    window.location.hash = '/';
  }

  return (
    <AuthContext.Provider value={{ session, setSession, toast, notify, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
