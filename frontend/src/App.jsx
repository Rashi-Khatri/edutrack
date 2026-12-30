import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import TeachersPage from './pages/TeachersPage';
import StudentsPage from './pages/StudentsPage';
import AttendancePage from './pages/AttendancePage';
import ChapterTestsPage from './pages/ChapterTestsPage';
import FeesPage from './pages/FeesPage';
import NoticePage from './pages/NoticePage';
import ProfilePage from './pages/ProfilePage';
import Modal from './components/Modal';
import apiClient from './api/client';
import { Building2, Save } from 'lucide-react';

export function App() {
  const { user, token, loading, refreshMe } = useAuth();
  const [activeTab, setActiveTab] = useState(() => {
    const path = typeof window !== 'undefined' ? window.location.pathname.replace(/^\//, '').toLowerCase() : '';
    const validTabs = ['dashboard', 'teachers', 'students', 'tests', 'attendance', 'fees', 'notice', 'profile'];
    return validTabs.includes(path) ? path : 'dashboard';
  });

  const prevUserIdRef = useRef(user?.id);

  // Synchronize route with activeTab, protect /teachers and /fees routes, and redirect on login/logout
  useEffect(() => {
    if (!token || !user) {
      // User logged out: reset activeTab to dashboard and clear user reference
      setActiveTab('dashboard');
      prevUserIdRef.current = null;
      return;
    }

    // If logging in afresh (transition from no user to user) or switching user, always redirect to dashboard
    if (prevUserIdRef.current !== user.id) {
      setActiveTab('dashboard');
      window.history.replaceState(null, '', '/dashboard');
      prevUserIdRef.current = user.id;
      return;
    }

    const path = window.location.pathname.replace(/^\//, '').toLowerCase();
    const validTabs = ['dashboard', 'teachers', 'students', 'tests', 'attendance', 'fees', 'notice', 'profile'];

    // Guard /teachers (Admin only) and /fees (Admin & Student only)
    if ((path === 'teachers' && user.role !== 'ADMIN') || (path === 'fees' && user.role === 'TEACHER')) {
      window.history.replaceState(null, '', '/dashboard');
      setActiveTab('dashboard');
      return;
    }

    if (validTabs.includes(path)) {
      setActiveTab(path);
    }
  }, [user, token]);

  // Keep route updated when activeTab changes and guard /teachers & /fees
  useEffect(() => {
    if (!token || !user) return;

    if ((activeTab === 'teachers' && user.role !== 'ADMIN') || (activeTab === 'fees' && user.role === 'TEACHER')) {
      setActiveTab('dashboard');
      window.history.replaceState(null, '', '/dashboard');
      return;
    }

    const currentPath = window.location.pathname.replace(/^\//, '').toLowerCase();
    if (currentPath !== activeTab) {
      window.history.pushState(null, '', `/${activeTab}`);
    }
  }, [activeTab, user, token]);

  // Handle browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.replace(/^\//, '').toLowerCase();
      const validTabs = ['dashboard', 'teachers', 'students', 'tests', 'attendance', 'fees', 'notice', 'profile'];

      if ((path === 'teachers' && user?.role !== 'ADMIN') || (path === 'fees' && user?.role === 'TEACHER')) {
        window.history.replaceState(null, '', '/dashboard');
        setActiveTab('dashboard');
        return;
      }

      if (validTabs.includes(path)) {
        setActiveTab(path);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [user]);

  // Institute Settings Modal (Admin Only)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [instituteName, setInstituteName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [address, setAddress] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState('');
  const [settingsError, setSettingsError] = useState('');

  const handleOpenSettings = () => {
    setInstituteName(user?.institute_name || '');
    setLogoUrl(user?.logo_url || '');
    setAddress(user?.address || '102 Knowledge Park, Ring Road, Surat, Gujarat - 395007');
    setSettingsSuccess('');
    setSettingsError('');
    setIsSettingsOpen(true);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSuccess('');
    setSettingsError('');

    try {
      await apiClient.patch('/tenants/current', {
        institute_name: instituteName.trim(),
        logo_url: logoUrl.trim() || null,
        address: address.trim() || null,
      });

      // Refresh current user state to update the top-left brand slot immediately
      await refreshMe();
      setSettingsSuccess('✅ Institute branding updated successfully!');
      setTimeout(() => {
        setIsSettingsOpen(false);
      }, 1200);
    } catch (err) {
      setSettingsError(err.response?.data?.detail || 'Failed to update institute branding');
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-sm font-bold text-slate-500">Loading EduTrack...</span>
        </div>
      </div>
    );
  }

  // Not logged in -> Show Login Page
  if (!token || !user) {
    return <LoginPage />;
  }

  return (
    <>
      <Layout
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenSettings={handleOpenSettings}
      >
        {activeTab === 'dashboard' && <DashboardPage />}
        {activeTab === 'teachers' && (
          user?.role === 'ADMIN' ? <TeachersPage /> : <DashboardPage />
        )}
        {activeTab === 'students' && <StudentsPage />}
        {activeTab === 'tests' && <ChapterTestsPage />}
        {activeTab === 'attendance' && <AttendancePage />}
        {activeTab === 'fees' && (
          user?.role !== 'TEACHER' ? <FeesPage /> : <DashboardPage />
        )}
        {activeTab === 'notice' && <NoticePage />}
        {activeTab === 'profile' && <ProfilePage onOpenSettings={handleOpenSettings} />}
      </Layout>

      {/* Admin Institute Branding Settings Modal */}
      <Modal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        title="Institute Branding & Information"
      >
        {settingsSuccess && (
          <div className="mb-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs font-bold">
            {settingsSuccess}
          </div>
        )}
        {settingsError && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-bold">
            {settingsError}
          </div>
        )}

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <p className="text-xs text-slate-500">
            Customize your school or institute's public identity. Updates will instantly reflect across all student and teacher portals.
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Institute Name
            </label>
            <input
              type="text"
              required
              value={instituteName}
              onChange={(e) => setInstituteName(e.target.value)}
              placeholder="e.g. Springfield Academy of Science"
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Institute Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 102 Knowledge Park, Ring Road, Surat, Gujarat - 395007"
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
            <p className="text-[11px] text-slate-400 mt-1">Official physical campus address printed on receipts</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Logo Image URL
            </label>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.png"
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
            <p className="text-[11px] text-slate-400 mt-1">Recommended: 200x200 PNG or SVG transparent icon</p>
          </div>

          {logoUrl && (
            <div className="p-3 bg-slate-50 rounded-2xl flex items-center gap-3">
              <span className="text-xs text-slate-400 font-semibold">Preview:</span>
              <img
                src={logoUrl}
                alt="Logo Preview"
                className="w-10 h-10 rounded-xl object-cover border border-slate-200"
                onError={(e) => (e.currentTarget.style.display = 'none')}
              />
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsSettingsOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold shadow-md shadow-sky-500/20 transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? 'Saving...' : 'Update Branding'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export default App;
