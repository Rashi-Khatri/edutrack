import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  ClipboardCheck,
  Bell,
  User as UserIcon,
  Menu,
  X,
  LogOut,
  Building2,
  BookOpen,
  Settings as SettingsIcon,
  Receipt,
  IndianRupee,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Layout = ({ activeTab, setActiveTab, onOpenSettings, children }) => {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Exact menu list per user instructions (excluding Finance, Calendar, Library, Message)
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    // Teachers tab: visible ONLY to Admin users
    ...(user?.role === 'ADMIN' ? [{ id: 'teachers', label: 'Teachers', icon: Users }] : []),
    // Students tab: visible to Admin and Teacher
    ...(user?.role !== 'STUDENT' ? [{ id: 'students', label: 'Students', icon: GraduationCap }] : []),
    // Chapter Tests / Marks tab for Teacher & Admin (and Student view)
    { id: 'tests', label: user?.role === 'STUDENT' ? 'My Marks' : 'Chapter Tests', icon: BookOpen },
    { id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
    // Fees Collection: Admin & Student portals only (between Attendance and Notice)
    ...(user?.role !== 'TEACHER'
      ? [{ id: 'fees', label: user?.role === 'STUDENT' ? 'My Fees' : 'Fees Collection', icon: IndianRupee }]
      : []),
    { id: 'notice', label: 'Notice', icon: Bell },
  ];

  const otherItems = [
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  const handleNavClick = (id) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // Reset scroll to top on tab switch so page headings are never obscured or tucked under header
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* ----------------- SIDEBAR ----------------- */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 h-screen bg-white border-r border-slate-100 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Top-Left Brand Slot: Dynamically displays the logged-in institute's logo and institute_name */}
        <div className="h-20 min-h-[72px] shrink-0 flex items-center justify-between px-6 border-b border-slate-50">
          <div className="flex items-center gap-3 overflow-hidden">
            {user?.logo_url ? (
              <img
                src={user.logo_url}
                alt={user.institute_name}
                className="w-10 h-10 rounded-2xl object-cover shadow-xs border border-slate-100 shrink-0"
                onError={(e) => {
                  // Fallback to avatar icon on image error
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-sky-400 to-indigo-500 flex items-center justify-center text-white shadow-xs shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-slate-800 truncate leading-snug" title={user?.institute_name || 'EduTrack'}>
                {user?.institute_name || 'EduTrack'}
              </h1>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                {user?.role} PORTAL
              </p>
            </div>
          </div>

          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-50"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Middle Navigation Links (Scrollable with overflow-y-auto) */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 space-y-6">
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-2.5">
              MENU
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all duration-150 ${
                      isActive
                        ? 'bg-[#E0F2FE] text-[#0284C7] shadow-xs'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#0284C7]' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-2.5">
              OTHER
            </div>
            <nav className="space-y-1">
              {otherItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all duration-150 ${
                      isActive
                        ? 'bg-[#E0F2FE] text-[#0284C7] shadow-xs'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#0284C7]' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Bottom User Quick Info / Logout (Pinned at bottom) */}
        <div className="p-3 border-t border-slate-100 shrink-0 bg-white">
          <div className="flex items-center justify-between p-2 rounded-2xl bg-slate-50/70 border border-slate-100">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 font-bold text-xs flex items-center justify-center shrink-0">
                {user?.full_name?.charAt(0) || 'U'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate">{user?.full_name}</p>
                <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={logout}
              title="Logout"
              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-white transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ----------------- MAIN CONTENT AREA ----------------- */}
      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">
        {/* Top Header Bar with consistent minimum height and shrink-0 */}
        <header className="min-h-[72px] h-18 bg-white/80 backdrop-blur-md sticky top-0 z-30 border-b border-slate-100 px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4 shrink-0">
          {/* Mobile hamburger menu toggle on left */}
          <div className="flex items-center">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-500 hover:bg-slate-100 focus:outline-none"
              aria-label="Open mobile navigation"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>

          {/* Right-side controls aligned cleanly to the far right */}
          <div className="flex items-center gap-3 ml-auto">
            {/* Admin-only Institute Settings quick button */}
            {user?.role === 'ADMIN' && (
              <button
                onClick={onOpenSettings}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-xl transition-colors border border-sky-200/60"
              >
                <SettingsIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Institute Branding</span>
              </button>
            )}

            {/* Clickable Role Pill -> Navigates to Profile */}
            <button
              onClick={() => handleNavClick('profile')}
              title="Profile • View Account & Institute Details"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold tracking-wide transition-all duration-150 cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 ${
                user?.role === 'ADMIN'
                  ? 'bg-purple-100 text-purple-700 hover:bg-purple-200/80 border border-purple-200/70'
                  : user?.role === 'TEACHER'
                  ? 'bg-amber-100 text-amber-800 hover:bg-amber-200/80 border border-amber-200/70'
                  : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200/80 border border-emerald-200/70'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>{user?.role}</span>
            </button>
          </div>
        </header>

        {/* Dynamic Page Content with proper padding offset */}
        <main className="flex-1 px-4 sm:px-6 md:px-8 pt-5 sm:pt-6 pb-12 md:pt-8 md:pb-16 max-w-7xl w-full mx-auto animate-fadeIn min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
