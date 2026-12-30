import React, { createContext, useContext, useState, useEffect } from 'react';
import apiClient from '../api/client';

const AuthContext = createContext(null);

const AUTH_KEYS = ['edutrack_token', 'edutrack_user', 'edutrack_redirect'];

const clearLegacyLocalStorage = () => {
  try {
    AUTH_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage access errors
  }
};

const clearAuthStorage = () => {
  try {
    AUTH_KEYS.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // Ignore storage access errors
  }
  clearLegacyLocalStorage();
};

const readStoredToken = () => {
  try {
    return sessionStorage.getItem('edutrack_token') || null;
  } catch {
    clearAuthStorage();
    return null;
  }
};

const readStoredUser = () => {
  try {
    const saved = sessionStorage.getItem('edutrack_user');
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== 'object' || !parsed.role) {
      clearAuthStorage();
      return null;
    }
    return parsed;
  } catch {
    // Corrupted JSON or inaccessible storage -> wipe stale/corrupted keys and fall back to LoginPage
    clearAuthStorage();
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  // Always clear stale legacy localStorage auth keys on startup
  const [token, setToken] = useState(() => {
    clearLegacyLocalStorage();
    return readStoredToken();
  });
  const [user, setUser] = useState(() => readStoredUser());
  const [loading, setLoading] = useState(true);

  // Load user profile on mount if token exists
  useEffect(() => {
    const initAuth = async () => {
      const storedToken = readStoredToken();
      if (storedToken) {
        try {
          const res = await apiClient.get('/auth/me');
          setUser(res.data);
          try {
            sessionStorage.setItem('edutrack_user', JSON.stringify(res.data));
          } catch {
            // Ignore storage quota errors
          }
        } catch (err) {
          console.error('Failed to load user profile:', err);
          logout();
        }
      } else {
        // Ensure partial/orphaned user state is cleared if no token exists
        setUser(null);
        clearAuthStorage();
      }
      setLoading(false);
    };

    initAuth();

    const handleLogoutEvent = () => logout();
    window.addEventListener('auth_logout', handleLogoutEvent);
    return () => window.removeEventListener('auth_logout', handleLogoutEvent);
  }, []);

  const login = async (subdomain, email, password, expectedRole = null) => {
    try {
      const res = await apiClient.post('/auth/login', {
        subdomain: subdomain.trim(),
        email: email.trim(),
        password,
      });

      const { access_token, user: userData } = res.data;

      // Validate role against expected login tab if provided
      if (expectedRole && userData.role !== expectedRole) {
        const tabNames = {
          ADMIN: 'Admin',
          TEACHER: 'Teachers',
          STUDENT: 'Students',
        };
        const correctTab = tabNames[userData.role] || userData.role;
        const roleLabel = userData.role === 'ADMIN' ? 'an Administrator' : userData.role === 'TEACHER' ? 'a Teacher' : 'a Student';
        return {
          success: false,
          message: `Access denied for this section. You are registered as ${roleLabel}. Please switch to the "${correctTab}" login tab to sign in.`,
        };
      }

      setToken(access_token);
      setUser(userData);
      try {
        clearLegacyLocalStorage();
        sessionStorage.setItem('edutrack_token', access_token);
        sessionStorage.setItem('edutrack_user', JSON.stringify(userData));
        sessionStorage.removeItem('edutrack_redirect');
      } catch {
        // Ignore storage write errors
      }

      // Always redirect directly to /dashboard
      window.history.replaceState(null, '', '/dashboard');

      return { success: true, user: userData };
    } catch (err) {
      const message = err.response?.data?.detail || 'Invalid institute code, email, or password.';
      return { success: false, message };
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    clearAuthStorage();
    window.history.replaceState(null, '', '/');
  };

  const refreshMe = async () => {
    try {
      const res = await apiClient.get('/auth/me');
      setUser(res.data);
      try {
        sessionStorage.setItem('edutrack_user', JSON.stringify(res.data));
      } catch {
        // Ignore storage write errors
      }
      return res.data;
    } catch (err) {
      console.error('Failed to refresh user profile:', err);
    }
  };

  return (
    <AuthContext.Provider value={{ token, user, loading, login, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
