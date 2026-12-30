import React, { createContext, useContext, useState, useEffect } from 'react';
import apiClient from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('edutrack_token'));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('edutrack_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  // Load user profile on mount if token exists
  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('edutrack_token');
      if (storedToken) {
        try {
          const res = await apiClient.get('/auth/me');
          setUser(res.data);
          localStorage.setItem('edutrack_user', JSON.stringify(res.data));
        } catch (err) {
          console.error('Failed to load user profile:', err);
          logout();
        }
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
      localStorage.setItem('edutrack_token', access_token);
      localStorage.setItem('edutrack_user', JSON.stringify(userData));

      // Always clear any saved redirect route and redirect directly to /dashboard
      localStorage.removeItem('edutrack_redirect');
      sessionStorage.removeItem('edutrack_redirect');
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
    localStorage.removeItem('edutrack_token');
    localStorage.removeItem('edutrack_user');
    // Clear any saved redirect routes or session paths on logout
    localStorage.removeItem('edutrack_redirect');
    sessionStorage.removeItem('edutrack_redirect');
    window.history.replaceState(null, '', '/');
  };

  const refreshMe = async () => {
    try {
      const res = await apiClient.get('/auth/me');
      setUser(res.data);
      localStorage.setItem('edutrack_user', JSON.stringify(res.data));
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
