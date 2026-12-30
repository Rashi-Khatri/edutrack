import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import './index.css';

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Root render error recovered:', error);
    try {
      ['edutrack_token', 'edutrack_user', 'edutrack_redirect'].forEach((key) => {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
      });
    } catch {
      // Ignore storage access errors
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-white rounded-3xl p-6 shadow-md border border-slate-100 text-center space-y-3">
            <h2 className="text-lg font-extrabold text-slate-800">Session Reset Required</h2>
            <p className="text-xs text-slate-500">
              Stale session data was cleared. Please reload to continue to the login page.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="w-full py-2.5 px-4 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold cursor-pointer"
            >
              Return to Login
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RootErrorBoundary>
      <AuthProvider>
        <App />
      </AuthProvider>
    </RootErrorBoundary>
  </React.StrictMode>
);
