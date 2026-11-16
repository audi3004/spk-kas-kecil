import { createContext, useContext, useEffect, useState } from 'react';
import {
  api,
  configureSession,
  logoutSession,
  refreshSession,
  sessionApi,
  setAccessToken,
} from '../services/api';
const Context = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    configureSession(setUser);
    refreshSession()
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => configureSession(() => {});
  }, []);
  async function login(values) {
    const { data } = await sessionApi.post('/auth/login', values);
    setAccessToken(data.data.accessToken);
    setUser(data.data.user);
  }
  async function logout() {
    try {
      await logoutSession();
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }
  async function refreshProfile() {
    const { data } = await api.get('/auth/me');
    setUser(data.data);
  }
  return (
    <Context.Provider value={{ user, loading, login, logout, refreshProfile }}>
      {children}
    </Context.Provider>
  );
}
export const useAuth = () => useContext(Context);
