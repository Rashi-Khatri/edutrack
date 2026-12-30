import axios from 'axios';

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE_URL = rawApiUrl
  ? rawApiUrl.endsWith('/api/v1')
    ? rawApiUrl
    : rawApiUrl.endsWith('/api')
    ? `${rawApiUrl}/v1`
    : `${rawApiUrl}/api/v1`
  : import.meta.env.DEV
  ? '/api/v1'
  : 'http://127.0.0.1:8000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('edutrack_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle 401 unauthorized
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token and saved route if invalid or expired
      if (!window.location.pathname.includes('/login')) {
        localStorage.removeItem('edutrack_token');
        localStorage.removeItem('edutrack_user');
        localStorage.removeItem('edutrack_redirect');
        sessionStorage.removeItem('edutrack_redirect');
        window.dispatchEvent(new Event('auth_logout'));
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
