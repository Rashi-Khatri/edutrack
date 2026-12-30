import React from 'react';
import { TrendingUp, TrendingDown, Users, GraduationCap, Award, CheckCircle } from 'lucide-react';

export const KpiCards = ({
  studentsCount = 0,
  teachersCount = 0,
  attendanceRate = '0.0%',
  role = 'ADMIN',
  studentAvgScore = '0.0%',
  studentAttendance = '0.0%',
  studentTestsTaken = 0,
  scoreBadgeText = null,
  scoreBadgeIcon = null,
  testsBadgeText = null,
  attendanceBadgeText = null,
  attendanceBadgeIcon = null,
}) => {
  // If the user is a student, we show personalized student stats
  if (role === 'STUDENT') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* Card 1: My Average Score - Pastel Purple (#D9D6FE) */}
        <div className="bg-[#D9D6FE] rounded-3xl p-6 shadow-sm border border-purple-200/40 relative overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/70 text-purple-700 shadow-xs">
              {scoreBadgeIcon === 'up' && <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />}
              {scoreBadgeIcon === 'down' && <TrendingDown className="w-3.5 h-3.5 text-rose-600" />}
              <span>{scoreBadgeText || (studentTestsTaken > 0 ? 'Graded' : 'No records yet')}</span>
            </span>
          </div>
          <div className="text-3xl lg:text-4xl font-extrabold text-slate-800 tracking-tight">
            {studentAvgScore}
          </div>
          <div className="text-sm font-medium text-slate-700 mt-1">
            Overall Average Score
          </div>
        </div>

        {/* Card 2: Tests Taken - Pastel Yellow (#FDE68A) */}
        <div className="bg-[#FDE68A] rounded-3xl p-6 shadow-sm border border-amber-200/50 relative overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/70 text-amber-800 shadow-xs">
              {studentTestsTaken > 0 ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5 text-amber-600" />
                  <span>{testsBadgeText || 'Completed'}</span>
                </>
              ) : (
                <span>{testsBadgeText || 'No tests yet'}</span>
              )}
            </span>
          </div>
          <div className="text-3xl lg:text-4xl font-extrabold text-slate-800 tracking-tight">
            {studentTestsTaken}
          </div>
          <div className="text-sm font-medium text-slate-700 mt-1">
            Chapter Tests Scored
          </div>
        </div>

        {/* Card 3: My Attendance - Pastel Sky Blue (#BAE6FD) */}
        <div className="bg-[#BAE6FD] rounded-3xl p-6 shadow-sm border border-sky-200/50 relative overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/70 text-sky-800 shadow-xs">
              {attendanceBadgeIcon === 'up' && <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />}
              {attendanceBadgeIcon === 'down' && <TrendingDown className="w-3.5 h-3.5 text-rose-600" />}
              <span>
                {attendanceBadgeText || (
                  parseFloat(studentAttendance) > 0 ? 'Consistent' : 'No records yet'
                )}
              </span>
            </span>
          </div>
          <div className="text-3xl lg:text-4xl font-extrabold text-slate-800 tracking-tight">
            {studentAttendance}
          </div>
          <div className="text-sm font-medium text-slate-700 mt-1">
            Attendance Rate
          </div>
        </div>
      </div>
    );
  }

  // Admin / Teacher View (Strictly 3 Pastel Cards matching the screenshot with 4th card removed)
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      {/* 1. Students Card - Soft Pastel Purple (#D9D6FE) */}
      <div className="bg-[#D9D6FE] rounded-3xl p-6 shadow-sm border border-purple-200/50 relative overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
        <div className="flex items-center justify-between mb-4">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/80 text-purple-700 shadow-xs">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
            <span>+15%</span>
          </span>
        </div>
        <div className="text-3xl lg:text-4xl font-extrabold text-slate-800 tracking-tight">
          {typeof studentsCount === 'number' ? studentsCount.toLocaleString() : studentsCount}
        </div>
        <div className="text-sm font-medium text-slate-700 mt-1">
          Students
        </div>
      </div>

      {/* 2. Teachers Card - Soft Pastel Warm Yellow (#FDE68A) */}
      <div className="bg-[#FDE68A] rounded-3xl p-6 shadow-sm border border-amber-200/50 relative overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
        <div className="flex items-center justify-between mb-4">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/80 text-amber-800 shadow-xs">
            <TrendingUp className="w-3.5 h-3.5 text-amber-700" />
            <span>+3%</span>
          </span>
        </div>
        <div className="text-3xl lg:text-4xl font-extrabold text-slate-800 tracking-tight">
          {typeof teachersCount === 'number' ? teachersCount.toLocaleString() : teachersCount}
        </div>
        <div className="text-sm font-medium text-slate-700 mt-1">
          Teachers
        </div>
      </div>

      {/* 3. Average Attendance/Staffs Card - Soft Pastel Sky Blue (#BAE6FD) */}
      <div className="bg-[#BAE6FD] rounded-3xl p-6 shadow-sm border border-sky-200/50 relative overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
        <div className="flex items-center justify-between mb-4">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/80 text-sky-800 shadow-xs">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
            <span>98.2%</span>
          </span>
        </div>
        <div className="text-3xl lg:text-4xl font-extrabold text-slate-800 tracking-tight">
          {attendanceRate}
        </div>
        <div className="text-sm font-medium text-slate-700 mt-1">
          Average Attendance
        </div>
      </div>
    </div>
  );
};

export default KpiCards;
