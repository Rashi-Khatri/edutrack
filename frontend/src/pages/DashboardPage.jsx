import React, { useState, useEffect } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Users,
  Award,
  ChevronDown,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import KpiCards from '../components/KpiCards';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';

export const DashboardPage = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [studentsCount, setStudentsCount] = useState(0);
  const [teachersCount, setTeachersCount] = useState(0);
  const [attendanceRate, setAttendanceRate] = useState('0.0%');
  const [demographics, setDemographics] = useState({
    total: 0,
    active_students: 0,
    boys: 0,
    girls: 0,
    boys_count: 0,
    girls_count: 0,
    boys_percentage: 0.0,
    girls_percentage: 0.0,
  });

  // Admin / Teacher Attendance Graph Live State
  const [attendanceTimeframe, setAttendanceTimeframe] = useState('weekly');
  const [attendanceClassFilter, setAttendanceClassFilter] = useState('all');
  const [classesList, setClassesList] = useState([]);
  const [attendanceChartData, setAttendanceChartData] = useState([]);
  const [attendanceAnalytics, setAttendanceAnalytics] = useState(null);
  const [loadingAttendance, setLoadingAttendance] = useState(false);

  // Student specific data
  const [myMarks, setMyMarks] = useState([]);
  const [studentTrends, setStudentTrends] = useState(null);
  const [studentAttendance, setStudentAttendance] = useState(null);
  const [selectedTrendSubject, setSelectedTrendSubject] = useState('');

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      try {
        if (user?.role === 'STUDENT') {
          // Fetch student personal marks & improvement trends
          try {
            const studentId = user.student_id;
            const requests = [
              apiClient.get('/marks/my-marks').catch(() => ({ data: [] })),
              apiClient.get('/attendance/my-attendance').catch(() => ({ data: null })),
            ];
            if (studentId) {
              requests.push(apiClient.get(`/students/${studentId}/trends`).catch(() => ({ data: null })));
            }

            const [marksRes, attRes, trendsRes] = await Promise.all(requests);
            setMyMarks(marksRes.data || []);
            setStudentAttendance(attRes.data);
            if (trendsRes?.data) {
              setStudentTrends(trendsRes.data);
            }
          } catch (err) {
            console.error('Error fetching student stats:', err);
          }
        } else {
          // Admin / Teacher stats - shared live database summary for both portals
          try {
            const [statsRes, classesRes] = await Promise.all([
              apiClient.get('/students/stats'),
              apiClient.get('/classes'),
            ]);
            if (statsRes.data) {
              const data = statsRes.data;
              const activeStudents = data.active_students ?? data.total ?? 0;
              const activeTeachers = data.active_teachers ?? data.teachers_count ?? 0;
              const avgAttendance = data.average_attendance !== undefined ? `${data.average_attendance}%` : (data.attendance_rate || '0.0%');

              setStudentsCount(activeStudents);
              setTeachersCount(activeTeachers);
              setDemographics(data);
              setAttendanceRate(avgAttendance);
            }
            if (classesRes.data && Array.isArray(classesRes.data)) {
              setClassesList(classesRes.data);
            }
          } catch (err) {
            console.error('Error fetching admin/teacher stats:', err);
          }
        }
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [user]);

  // Fetch live student attendance analytics when timeframe or class filter changes
  useEffect(() => {
    if (user?.role === 'STUDENT') return;

    const fetchAttendanceAnalytics = async () => {
      setLoadingAttendance(true);
      try {
        const params = { timeframe: attendanceTimeframe };
        if (attendanceClassFilter.startsWith('grade:')) {
          params.grade_name = attendanceClassFilter.replace('grade:', '');
        } else if (attendanceClassFilter.startsWith('class:')) {
          params.class_id = attendanceClassFilter.replace('class:', '');
        }

        const res = await apiClient.get('/attendance/analytics', { params });
        if (res.data) {
          setAttendanceAnalytics(res.data);
          setAttendanceChartData(res.data.chart_data || []);
          if (res.data.overall_attendance_rate !== undefined) {
            setAttendanceRate(`${res.data.overall_attendance_rate}%`);
          }
        }
      } catch (err) {
        console.error('Failed to fetch attendance analytics:', err);
      } finally {
        setLoadingAttendance(false);
      }
    };

    fetchAttendanceAnalytics();
  }, [attendanceTimeframe, attendanceClassFilter, user]);

  // Distinct grades from classes list
  const distinctGrades = Array.from(new Set(classesList.map((c) => c.name))).filter(Boolean);

  // Data for Student Ratio Donut Chart (Matching SchoolHub Screenshot & Live Database)
  const studentRatioData = [
    { name: 'Boys', value: demographics.boys || 0, color: '#BAE6FD' },
    { name: 'Girls', value: demographics.girls || 0, color: '#FDE68A' },
  ];

  // Dynamic max Y-Axis domain for attendance chart
  const maxStudentsDomain = Math.max(
    ...attendanceChartData.map((d) => Math.max(d.present || 0, d.absent || 0)),
    attendanceAnalytics?.total_students || 4,
    5
  );

  // ---------------- STUDENT READ-ONLY VIEW ----------------
  if (user?.role === 'STUDENT') {
    const availableSubjects = studentTrends?.subjects || [];
    const activeSubject =
      availableSubjects.find((s) => s.subject_name === selectedTrendSubject) ||
      availableSubjects[0] ||
      null;

    // Progression data strictly from actual graded tests for this student (no static fallback)
    const progressionData = activeSubject
      ? [...(activeSubject.chapter_progression || [])].sort(
          (a, b) => new Date(a.test_date) - new Date(b.test_date)
        )
      : [];

    const hasMarks = myMarks.length > 0;
    const avgScoreNum = hasMarks && studentTrends?.overall_average_percentage !== undefined
      ? parseFloat(studentTrends.overall_average_percentage)
      : 0;
    const avgScoreStr = hasMarks ? `${avgScoreNum}%` : '0.0%';

    const totalAttRecords = studentAttendance?.total_days ?? studentAttendance?.total_records ?? 0;
    const attPctNum = totalAttRecords > 0 && studentAttendance?.attendance_percentage !== undefined
      ? parseFloat(studentAttendance.attendance_percentage)
      : 0;
    const attPctStr = totalAttRecords > 0 ? `${attPctNum}%` : '0.0%';

    const trendDirection = activeSubject?.trend_direction || 'UPWARD';
    const firstScore = progressionData[0]?.percentage ?? 0;
    const lastScore = progressionData[progressionData.length - 1]?.percentage ?? 0;
    const diffScore = Math.round((lastScore - firstScore) * 10) / 10;

    return (
      <div className="space-y-8 animate-fadeIn">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-600 rounded-3xl p-6 md:p-8 text-white shadow-md relative overflow-hidden">
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/20 backdrop-blur-xs text-white mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Student Performance Portal</span>
            </span>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.full_name}! 👋
            </h2>
            <p className="text-sky-100 text-sm mt-1 max-w-xl">
              Track your chapter test improvements, attendance record, and upcoming assessments.
            </p>
          </div>
          <div className="absolute right-0 bottom-0 translate-x-8 translate-y-8 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        </div>

        {/* 3 Pastel KPI Cards */}
        <KpiCards
          role="STUDENT"
          studentAvgScore={avgScoreStr}
          studentTestsTaken={myMarks.length}
          studentAttendance={attPctStr}
          scoreBadgeText={!hasMarks ? 'No records yet' : (progressionData.length >= 2 ? `${diffScore >= 0 ? `+${diffScore}%` : `${diffScore}%`}` : 'Graded')}
          scoreBadgeIcon={!hasMarks ? null : (progressionData.length >= 2 ? (diffScore >= 0 ? 'up' : 'down') : 'up')}
          testsBadgeText={myMarks.length > 0 ? 'Completed' : 'No tests yet'}
          attendanceBadgeText={totalAttRecords === 0 || attPctNum === 0 ? 'No records yet' : (attPctNum >= 85 ? 'Consistent' : 'Low')}
          attendanceBadgeIcon={totalAttRecords === 0 || attPctNum === 0 ? null : (attPctNum >= 85 ? 'up' : 'down')}
        />

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Chart 1: Chapter Test Improvement Progression (Chronological Line Chart) */}
          <div className="bg-white rounded-3xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    Chapter Test Improvement Trends
                  </h3>
                  <p className="text-xs text-slate-400">
                    Percentage score across tests in chronological order
                  </p>
                </div>
                {/* Only display trend trajectory badge when at least 2 tests are graded */}
                {progressionData.length >= 2 && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border self-start sm:self-auto ${
                      trendDirection === 'UPWARD' || diffScore > 0
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : trendDirection === 'DECLINING' || diffScore < 0
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-sky-50 text-sky-700 border-sky-200'
                    }`}
                  >
                    {diffScore >= 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {trendDirection === 'UPWARD' || diffScore > 0
                        ? `UPWARD (+${Math.abs(diffScore)}%)`
                        : trendDirection === 'DECLINING' || diffScore < 0
                        ? `DECLINING (-${Math.abs(diffScore)}%)`
                        : `STEADY (${diffScore}%)`}
                    </span>
                  </span>
                )}
              </div>

              {/* Subject Selector Tabs */}
              {availableSubjects.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3 scrollbar-none">
                  {availableSubjects.map((subj) => {
                    const isSelected =
                      (activeSubject && activeSubject.subject_name === subj.subject_name) ||
                      (!selectedTrendSubject && subj === availableSubjects[0]);
                    return (
                      <button
                        key={subj.subject_id}
                        onClick={() => setSelectedTrendSubject(subj.subject_name)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                          isSelected
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {subj.subject_name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {progressionData.length === 0 ? (
              <div className="h-72 w-full mt-2 flex flex-col items-center justify-center p-6 text-center border-2 border-dashed border-slate-100 rounded-3xl bg-slate-50/50">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mb-3">
                  <BookOpen className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-700">No chapter tests graded yet</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm leading-relaxed">
                  Your score progression will appear here once your teacher enters marks.
                </p>
              </div>
            ) : (
              <div className="h-72 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={progressionData}
                    margin={{ top: 15, right: 20, left: -10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis
                      dataKey="test_date"
                      tickFormatter={(val, idx) => {
                        const item = progressionData[idx];
                        if (item?.chapters_covered) {
                          return item.chapters_covered.split(',')[0];
                        }
                        return `Ch ${item?.chapter_number || idx + 1}`;
                      }}
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                    />
                    <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} tickLine={false} unit="%" />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-slate-900 text-white rounded-2xl p-3.5 shadow-xl border border-slate-700 space-y-1.5 max-w-xs animate-fadeIn">
                              <div className="font-extrabold text-xs sm:text-sm text-sky-300 leading-snug">
                                {data.test_title || 'Assessment'}
                              </div>
                              {data.chapters_covered ? (
                                <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                                  <span className="text-slate-400">Chapters:</span>
                                  <span className="bg-amber-400/20 px-2 py-0.5 rounded-lg border border-amber-400/30 font-bold">
                                    {data.chapters_covered}
                                  </span>
                                </div>
                              ) : (
                                <div className="text-xs text-slate-300">
                                  Chapter {data.chapter_number}
                                </div>
                              )}
                              <div className="flex items-center justify-between gap-4 pt-1.5 border-t border-slate-800 text-xs">
                                <span className="text-slate-400">Score Obtained:</span>
                                <span className="font-bold text-emerald-400">
                                  {data.marks_obtained} / {data.max_marks} ({data.percentage}%)
                                </span>
                              </div>
                              {data.test_date && (
                                <div className="text-[10px] text-slate-400 pt-0.5">
                                  Date: {data.test_date}
                                </div>
                              )}
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="percentage"
                      stroke="#6366F1"
                      strokeWidth={3}
                      dot={{ fill: '#6366F1', strokeWidth: 2, r: 5 }}
                      activeDot={{ r: 7 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Chart 2: Attendance Summary Widget */}
          <div className="bg-white rounded-3xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-slate-800">My Attendance Summary</h3>
                <span className="text-xs font-semibold text-sky-600 bg-sky-50 px-2.5 py-1 rounded-full">
                  Past 30 Days
                </span>
              </div>
              <p className="text-xs text-slate-400 mb-6">
                Regular attendance contributes significantly to continuous academic performance.
              </p>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 text-center">
                  <div className="text-2xl font-extrabold text-emerald-700">
                    {studentAttendance?.present_days ?? 0}
                  </div>
                  <div className="text-[11px] font-bold text-emerald-800 uppercase mt-0.5">Present</div>
                </div>
                <div className="bg-rose-50 border border-rose-100 rounded-2xl p-4 text-center">
                  <div className="text-2xl font-extrabold text-rose-700">
                    {studentAttendance?.absent_days ?? 0}
                  </div>
                  <div className="text-[11px] font-bold text-rose-800 uppercase mt-0.5">Absent</div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">Total School Days Logged</span>
              <span className="text-sm font-extrabold text-slate-800">
                {(studentAttendance?.total_days ?? studentAttendance?.total_records ?? 0)} Days
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- ADMIN / TEACHER DASHBOARD VIEW (MATCHING SCREENSHOT) ----------------
  return (
    <div className="space-y-8 animate-fadeIn">
      {/* 3 Pastel KPI Cards (Awards 4th Card Removed) */}
      <KpiCards
        role={user?.role}
        studentsCount={studentsCount}
        teachersCount={teachersCount}
        attendanceRate={attendanceRate}
      />

      {/* Main Visuals Grid (Matching SchoolHub Screenshot Layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Widget: Students Demographics Gauge/Donut (4 cols) */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-800">Students</h3>
            </div>

            {/* Circular Donut Gauge */}
            <div className="relative h-60 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={studentRatioData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={95}
                    paddingAngle={6}
                    dataKey="value"
                    stroke="none"
                  >
                    {studentRatioData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>

              {/* Center Icon (Boys & Girls Icon matching screenshot) */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <div className="flex items-center gap-1 text-slate-400">
                  <Users className="w-7 h-7 text-sky-400" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Labels: Boys & Girls dynamic counts & percentages */}
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-50 text-center">
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#BAE6FD]" />
                <span className="text-sm font-extrabold text-slate-800">
                  {demographics.boys.toLocaleString()}
                </span>
              </div>
              <span className="text-xs text-slate-400 font-medium">
                Boys ({demographics.boys_percentage}%)
              </span>
            </div>
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FDE68A]" />
                <span className="text-sm font-extrabold text-slate-800">
                  {demographics.girls.toLocaleString()}
                </span>
              </div>
              <span className="text-xs text-slate-400 font-medium">
                Girls ({demographics.girls_percentage}%)
              </span>
            </div>
          </div>
        </div>

        {/* Right Widget: Attendance Double Bar Chart (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <h3 className="text-base font-bold text-slate-800">Attendance</h3>

              {/* Dropdown Filters (Interactive Weekly, Grade 10) */}
              <div className="flex items-center gap-2">
                {/* Timeframe Dropdown */}
                <div className="relative inline-flex items-center">
                  <select
                    value={attendanceTimeframe}
                    onChange={(e) => setAttendanceTimeframe(e.target.value)}
                    className="appearance-none pl-3 pr-7 py-1.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-colors"
                  >
                    <option value="weekly">Weekly</option>
                    <option value="last_week">Last Week</option>
                    <option value="monthly">Monthly</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-none" />
                </div>

                {/* Class / Grade Dropdown */}
                <div className="relative inline-flex items-center">
                  <select
                    value={attendanceClassFilter}
                    onChange={(e) => setAttendanceClassFilter(e.target.value)}
                    className="appearance-none pl-3 pr-7 py-1.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-colors"
                  >
                    <option value="all">All Classes</option>
                    {distinctGrades.length > 0 && (
                      <optgroup label="By Grade">
                        {distinctGrades.map((grade) => (
                          <option key={`grade-${grade}`} value={`grade:${grade}`}>
                            {grade}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {classesList.length > 0 && (
                      <optgroup label="By Section">
                        {classesList.map((cls) => (
                          <option key={`class-${cls.id}`} value={`class:${cls.id}`}>
                            {cls.name} - {cls.section}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Legend (Total Present yellow, Total Absent sky blue) */}
            <div className="flex items-center gap-6 mb-6 text-xs font-medium">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#FDE68A]" />
                <span className="text-slate-600">Total Present</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#BAE6FD]" />
                <span className="text-slate-600">Total Absent</span>
              </div>
            </div>

            {/* Double Bar Chart */}
            <div className="h-64 w-full relative">
              {loadingAttendance && (
                <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] flex items-center justify-center z-10 rounded-2xl">
                  <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                </div>
              )}
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={attendanceChartData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  barGap={8}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F8FAFC" />
                  <XAxis dataKey="day" stroke="#94A3B8" fontSize={12} tickLine={false} />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={12}
                    tickLine={false}
                    allowDecimals={false}
                    domain={[0, maxStudentsDomain]}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-slate-900/95 backdrop-blur-xs text-white rounded-2xl p-3 shadow-xl border border-slate-800 text-xs space-y-1.5 min-w-[140px]">
                            <div className="font-bold text-slate-200 flex items-center justify-between border-b border-slate-800 pb-1">
                              <span>{label}</span>
                              {data.date && <span className="text-[10px] text-slate-400 font-normal">{data.date}</span>}
                            </div>
                            <div className="flex items-center justify-between gap-3 text-amber-300 font-semibold">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-[#FDE68A]" />
                                <span>Present:</span>
                              </div>
                              <span>{data.present} ({data.percentage}%)</span>
                            </div>
                            <div className="flex items-center justify-between gap-3 text-sky-300 font-semibold">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-[#BAE6FD]" />
                                <span>Absent:</span>
                              </div>
                              <span>{data.absent}</span>
                            </div>
                            <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                              <span>Total Students:</span>
                              <span className="font-bold text-slate-200">{data.total}</span>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="present" fill="#FDE68A" radius={[6, 6, 0, 0]} barSize={14} name="Total Present" />
                  <Bar dataKey="absent" fill="#BAE6FD" radius={[6, 6, 0, 0]} barSize={14} name="Total Absent" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
export const AdminDashboard = DashboardPage;
export const TeacherDashboard = DashboardPage;
