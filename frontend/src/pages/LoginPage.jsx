import React, { useState } from 'react';
import {
  Building2,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  GraduationCap,
  Users,
  Eye,
  EyeOff,
  School,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage = () => {
  const { login } = useAuth();
  const [selectedRole, setSelectedRole] = useState('ADMIN'); // 'ADMIN' | 'TEACHER' | 'STUDENT'
  const [subdomain, setSubdomain] = useState('apex');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Tab configurations
  const roleConfig = {
    ADMIN: {
      label: 'Admin',
      icon: ShieldCheck,
      badgeText: 'Admin Portal',
      emailPlaceholder: 'admin@institute.edu',
      buttonLabel: 'Sign In as Admin',
      tabActiveBg: 'bg-purple-600 text-white shadow-sm shadow-purple-500/25',
      badgeClass: 'bg-purple-50 text-purple-700 border-purple-200/70',
      btnGradient: 'from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 shadow-purple-500/20',
      ringFocus: 'focus:border-purple-500 focus:ring-purple-100',
    },
    TEACHER: {
      label: 'Teachers',
      icon: Users,
      badgeText: 'Teacher & Faculty Portal',
      emailPlaceholder: 'teacher@institute.edu',
      buttonLabel: 'Sign In as Teacher',
      tabActiveBg: 'bg-amber-500 text-white shadow-sm shadow-amber-500/25',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/70',
      btnGradient: 'from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-amber-500/20',
      ringFocus: 'focus:border-amber-500 focus:ring-amber-100',
    },
    STUDENT: {
      label: 'Students',
      icon: GraduationCap,
      badgeText: 'Student Academic Portal',
      emailPlaceholder: 'student@institute.edu',
      buttonLabel: 'Sign In as Student',
      tabActiveBg: 'bg-sky-500 text-white shadow-sm shadow-sky-500/25',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200/70',
      btnGradient: 'from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 shadow-sky-500/20',
      ringFocus: 'focus:border-sky-500 focus:ring-sky-100',
    },
  };

  const currentRole = roleConfig[selectedRole];
  const CurrentIcon = currentRole.icon;

  const handleTabChange = (role) => {
    setSelectedRole(role);
    setErrorMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);

    const result = await login(subdomain, email, password, selectedRole);
    if (result.success) {
      // Clear any saved redirect route and ensure navigation directly to /dashboard
      localStorage.removeItem('edutrack_redirect');
      sessionStorage.removeItem('edutrack_redirect');
      window.history.replaceState(null, '', '/dashboard');
    } else {
      setErrorMessage(result.message);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-[#F1F5F9] to-[#E2E8F0] flex flex-col items-center justify-center p-4 sm:p-6">
      {/* Platform Welcoming Header */}
      <div className="text-center mb-6 max-w-md w-full animate-fadeIn">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white shadow-2xs border border-slate-200/70 text-xs font-bold text-slate-700 mb-3">
          <School className="w-3.5 h-3.5 text-sky-600" />
          <span>School & Institute Portal</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 tracking-tight">
          Welcome to EduTrack
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Sign in to access your school or institute account
        </p>
      </div>

      {/* Login Card */}
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 p-6 sm:p-8 transition-all">
        {/* 3-Segment Role Tab Switcher */}
        <div className="mb-6">
          <div className="grid grid-cols-3 p-1.5 bg-slate-100/80 rounded-2xl gap-1">
            {Object.keys(roleConfig).map((roleKey) => {
              const cfg = roleConfig[roleKey];
              const TabIcon = cfg.icon;
              const isActive = selectedRole === roleKey;
              return (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => handleTabChange(roleKey)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
                    isActive
                      ? cfg.tabActiveBg
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{cfg.label}</span>
                </button>
              );
            })}
          </div>

          {/* Dynamic Role Access Indicator */}
          <div className="mt-3.5 flex items-center justify-center">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors ${currentRole.badgeClass}`}
            >
              <CurrentIcon className="w-3.5 h-3.5" />
              <span>{currentRole.badgeText}</span>
            </span>
          </div>
        </div>

        {/* Error Message */}
        {errorMessage && (
          <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-700 text-xs font-semibold flex items-start gap-2.5 animate-fadeIn">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Institute Code */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Institute Code
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={subdomain}
                onChange={(e) => setSubdomain(e.target.value)}
                placeholder="e.g. apex"
                className={`w-full pl-10 pr-4 py-2.5 sm:py-3 bg-slate-50 rounded-2xl text-sm font-medium text-slate-800 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 transition-all ${currentRole.ringFocus}`}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1 pl-1">
              Enter your institution's code (default: <span className="font-semibold text-slate-600">apex</span>)
            </p>
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={currentRole.emailPlaceholder}
                className={`w-full pl-10 pr-4 py-2.5 sm:py-3 bg-slate-50 rounded-2xl text-sm font-medium text-slate-800 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 transition-all ${currentRole.ringFocus}`}
              />
            </div>
          </div>

          {/* Password with Eye Show/Hide Toggle */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full pl-10 pr-11 py-2.5 sm:py-3 bg-slate-50 rounded-2xl text-sm font-medium text-slate-800 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 transition-all ${currentRole.ringFocus}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors focus:outline-none"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className={`w-full mt-3 py-3 px-4 bg-gradient-to-r text-white rounded-2xl text-xs sm:text-sm font-bold shadow-md flex items-center justify-center gap-2 transition-all transform active:scale-98 disabled:opacity-50 cursor-pointer ${currentRole.btnGradient}`}
          >
            {loading ? (
              <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            ) : (
              <>
                <span>{currentRole.buttonLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>

      {/* Clean Footer note */}
      <p className="text-[11px] text-slate-400 mt-6 text-center">
        EduTrack • School & Institute Portal
      </p>
    </div>
  );
};

export default LoginPage;
