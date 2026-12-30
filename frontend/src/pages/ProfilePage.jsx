import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Shield,
  Building2,
  Key,
  LogOut,
  Settings as SettingsIcon,
  Phone,
  MapPin,
  UserCheck,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';

export const ProfilePage = ({ onOpenSettings }) => {
  const { user, logout } = useAuth();
  const [studentProfile, setStudentProfile] = useState(null);
  const [loadingStudent, setLoadingStudent] = useState(false);

  useEffect(() => {
    if (user?.role === 'STUDENT') {
      const fetchStudentMe = async () => {
        setLoadingStudent(true);
        try {
          const res = await apiClient.get('/students/me');
          setStudentProfile(res.data);
        } catch (err) {
          console.error('Failed to load student profile:', err);
        } finally {
          setLoadingStudent(false);
        }
      };
      fetchStudentMe();
    }
  }, [user]);

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fadeIn">
      <div>
        <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight">
          User & Institute Profile
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Review your account permissions and institutional affiliation.
        </p>
      </div>

      {/* Profile Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xs border border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-slate-100">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-sky-400 to-indigo-600 text-white font-extrabold text-3xl flex items-center justify-center shadow-md shadow-sky-500/20">
            {user?.full_name?.charAt(0) || 'U'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xl font-extrabold text-slate-800">{user?.full_name}</h3>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${
                  user?.role === 'ADMIN'
                    ? 'bg-purple-100 text-purple-700'
                    : user?.role === 'TEACHER'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {user?.role}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">{user?.email}</p>
          </div>
        </div>

        {/* Student Academic & Parental Details (If Student role) */}
        {user?.role === 'STUDENT' && (
          <div className="mt-6 p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <GraduationCap className="w-4 h-4 text-sky-500" />
              <span>Student Academic & Guardian Information</span>
            </div>

            {loadingStudent ? (
              <div className="text-xs text-slate-400 py-4 text-center">Loading student details...</div>
            ) : studentProfile ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200/70">
                    <span className="text-slate-400 block font-semibold mb-0.5">Admission No</span>
                    <span className="font-extrabold text-slate-800 text-sm">
                      {studentProfile.admission_number}
                    </span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-slate-200/70">
                    <span className="text-slate-400 block font-semibold mb-0.5">Roll Number</span>
                    <span className="font-extrabold text-slate-800 text-sm">
                      #{studentProfile.roll_number}
                    </span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-slate-200/70">
                    <span className="text-slate-400 block font-semibold mb-0.5">Class & Section</span>
                    <span className="font-bold text-slate-800">
                      {studentProfile.class_?.name} - {studentProfile.class_?.section}
                    </span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-slate-200/70">
                    <span className="text-slate-400 block font-semibold mb-0.5">Gender</span>
                    <span className="font-bold text-slate-800">
                      {studentProfile.gender || 'Not specified'}
                    </span>
                  </div>
                </div>

                {/* Father & Mother Guardian Information */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3.5 bg-white rounded-2xl border border-slate-200/70 shadow-2xs">
                    <div className="text-[11px] font-extrabold text-sky-600 uppercase flex items-center gap-1.5 mb-1">
                      <span className="w-2 h-2 rounded-full bg-sky-400" />
                      <span>Father Details</span>
                    </div>
                    <div className="font-extrabold text-slate-800 text-sm">
                      {studentProfile.father_name || 'Not provided'}
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-sky-500" />
                      <span>{studentProfile.father_contact || 'No contact registered'}</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-white rounded-2xl border border-slate-200/70 shadow-2xs">
                    <div className="text-[11px] font-extrabold text-pink-600 uppercase flex items-center gap-1.5 mb-1">
                      <span className="w-2 h-2 rounded-full bg-pink-400" />
                      <span>Mother Details</span>
                    </div>
                    <div className="font-extrabold text-slate-800 text-sm">
                      {studentProfile.mother_name || 'Not provided'}
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-pink-500" />
                      <span>{studentProfile.mother_contact || 'No contact registered'}</span>
                    </div>
                  </div>
                </div>

                {studentProfile.address && (
                  <div className="flex items-center gap-2 text-xs text-slate-600 pt-1">
                    <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <span>Address: <strong className="text-slate-800">{studentProfile.address}</strong></span>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}

        {/* Institute Info Box */}
        <div className="mt-6 p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Affiliated Institute
          </div>
          <div className="flex items-center gap-3">
            {user?.logo_url ? (
              <img
                src={user.logo_url}
                alt="Logo"
                className="w-12 h-12 rounded-2xl object-cover border border-slate-200"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                <Building2 className="w-6 h-6" />
              </div>
            )}
            <div>
              <h4 className="text-sm font-extrabold text-slate-800">{user?.institute_name}</h4>
              <p className="text-xs text-slate-400">
                Subdomain Code: <strong className="text-slate-700">{user?.institute?.subdomain || 'apex'}</strong>
              </p>
              {user?.address && (
                <p className="text-xs text-slate-500 mt-1 flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>{user.address}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 justify-between">
          {user?.role === 'ADMIN' ? (
            <button
              onClick={onOpenSettings}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold shadow-md shadow-sky-500/20 transition-all"
            >
              <SettingsIcon className="w-4 h-4" />
              <span>Edit Institute Name & Logo</span>
            </button>
          ) : (
            <div className="text-xs text-slate-400">
              Account managed by Institute Administrator.
            </div>
          )}

          <button
            onClick={logout}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors border border-rose-100"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
