import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  loginUser,
  getCurrentUser,
  getStoredToken,
  setStoredToken,
  clearStoredToken,
} from '../services/api';

const AuthContext = createContext(null);

export function getHomeRouteForRole(role) {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'instructor') return '/instructor/dashboard';
  if (role === 'learner') return '/learner/dashboard';
  return '/login';
}

export function getUserInitials(name) {
  if (!name || typeof name !== 'string') return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AuthProvider({ children }) {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [authLoading, setAuthLoading] = useState(() => Boolean(getStoredToken()));
  const [authNotice, setAuthNotice] = useState('');

  const clearSession = useCallback((noticeMessage = '') => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    if (noticeMessage) {
      setAuthNotice(noticeMessage);
    }
  }, []);

  const restoreSession = useCallback(async () => {
    const existingToken = getStoredToken();
    if (!existingToken) {
      setToken(null);
      setUser(null);
      setAuthLoading(false);
      return null;
    }

    try {
      setAuthLoading(true);
      const res = await getCurrentUser();
      if (res?.success && res.data?.user) {
        setToken(existingToken);
        setUser(res.data.user);
        setAuthNotice('');
        return res.data.user;
      }
      clearSession('Session could not be verified. Please sign in again.');
      return null;
    } catch (err) {
      const status = err.response?.status;
      if (status === 401) {
        clearSession(
          err.response?.data?.message || 'Your session has expired or is invalid. Please sign in again.'
        );
      } else {
        // Network or server issue while restoring token
        clearSession('Unable to verify session with server. Please sign in again.');
      }
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  // Listen for 401 unauthorized events triggered by Axios interceptor
  useEffect(() => {
    const handleAuthExpired = (event) => {
      const message =
        event?.detail?.message || 'Your session has expired or is invalid. Please sign in again.';
      clearSession(message);
      navigate('/login', { replace: true });
    };

    window.addEventListener('cc:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('cc:auth-expired', handleAuthExpired);
  }, [clearSession, navigate]);

  const login = async (email, password) => {
    const res = await loginUser({ email, password });
    if (res?.success && res.data?.token && res.data?.user) {
      setStoredToken(res.data.token);
      setToken(res.data.token);
      setUser(res.data.user);
      setAuthNotice('');
      return res.data.user;
    }
    throw new Error(res?.message || 'Login failed');
  };

  const logout = useCallback(
    (noticeMessage = '') => {
      clearSession(noticeMessage);
      navigate('/login', { replace: true });
    },
    [clearSession, navigate]
  );

  const role = user?.role || null;
  const isAuthenticated = Boolean(user && token);
  const isAdmin = role === 'admin';
  const isInstructor = role === 'instructor';
  const isLearner = role === 'learner';
  const canManageCourses = isAdmin || isInstructor;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role,
        isAuthenticated,
        authLoading,
        authNotice,
        clearAuthNotice: () => setAuthNotice(''),
        isAdmin,
        isInstructor,
        isLearner,
        canManageCourses,
        login,
        logout,
        refreshUser: restoreSession,
        getHomeRoute: () => getHomeRouteForRole(role),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
