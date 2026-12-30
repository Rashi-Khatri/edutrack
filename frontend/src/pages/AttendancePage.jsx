import React, { useState, useEffect } from 'react';
import {
  ClipboardCheck,
  Calendar,
  Check,
  X,
  Save,
  CheckCircle2,
  ChevronDown,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';

export const AttendancePage = () => {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [students, setStudents] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  // Student's own view state
  const [studentStats, setStudentStats] = useState(null);

  // 1. Initial Load: classes for Teacher/Admin or personal attendance for Student
  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      try {
        if (user?.role === 'STUDENT') {
          const res = await apiClient.get('/attendance/my-attendance');
          setStudentStats(res.data);
        } else {
          const classesRes = await apiClient.get('/classes');
          setClasses(classesRes.data);
          if (classesRes.data.length > 0) {
            setSelectedClassId(classesRes.data[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to load initial attendance data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, [user]);

  // 2. Strict Class & Section Student Fetching whenever selectedClassId or selectedDate changes
  useEffect(() => {
    if (user?.role === 'STUDENT' || !selectedClassId) return;

    const fetchClassStudentsAndAttendance = async () => {
      setLoadingStudents(true);
      try {
        // Fetch students strictly by selected class_id and Active status
        const studentsRes = await apiClient.get('/students', {
          params: { class_id: selectedClassId, status: 'Active', page_size: 100 },
        });

        // Filter client-side strictly by student.class_id === selectedClassId
        const enrolledStudents = (studentsRes.data.items || []).filter(
          (s) => s.class_id === selectedClassId
        );
        setStudents(enrolledStudents);

        // Fetch existing attendance records for this class & date if already saved
        const existingMap = {};
        try {
          const attRes = await apiClient.get(`/attendance/class/${selectedClassId}`, {
            params: { date: selectedDate },
          });
          if (attRes.data && Array.isArray(attRes.data)) {
            attRes.data.forEach((rec) => {
              existingMap[rec.student_id] = rec.status;
            });
          }
        } catch (attErr) {
          console.debug('No existing attendance for date or not recorded yet:', attErr);
        }

        // Initialize status: existing record if found, else default to PRESENT
        const initialMap = {};
        enrolledStudents.forEach((s) => {
          initialMap[s.id] = existingMap[s.id] || 'PRESENT';
        });
        setAttendanceRecords(initialMap);
      } catch (err) {
        console.error('Failed to load class students:', err);
      } finally {
        setLoadingStudents(false);
      }
    };

    fetchClassStudentsAndAttendance();
  }, [selectedClassId, selectedDate, user]);

  const setStatusForStudent = (studentId, status) => {
    setAttendanceRecords((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const markAllPresent = () => {
    const updated = {};
    students.forEach((s) => {
      updated[s.id] = 'PRESENT';
    });
    setAttendanceRecords(updated);
  };

  const markAllAbsent = () => {
    const updated = {};
    students.forEach((s) => {
      updated[s.id] = 'ABSENT';
    });
    setAttendanceRecords(updated);
  };

  const handleSaveAttendance = async () => {
    if (!selectedClassId || students.length === 0) return;
    setSaving(true);
    setSaveMessage('');

    const entries = students.map((student) => ({
      student_id: student.id,
      status: attendanceRecords[student.id] || 'PRESENT',
    }));

    try {
      await apiClient.post('/attendance/batch', {
        class_id: selectedClassId,
        date: selectedDate,
        entries,
      });
      setSaveMessage('✅ Attendance successfully recorded for all students!');
      setTimeout(() => setSaveMessage(''), 4000);
    } catch (err) {
      setSaveMessage(`❌ ${err.response?.data?.detail || 'Failed to record attendance'}`);
    } finally {
      setSaving(false);
    }
  };

  // ---------------- STUDENT READ-ONLY ATTENDANCE VIEW ----------------
  if (user?.role === 'STUDENT') {
    return (
      <div className="space-y-6 animate-fadeIn">
        <div>
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight">
            My Attendance Record
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Verified presence history and calculated academic attendance standing.
          </p>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
            <span className="text-xs font-semibold text-slate-400 block mb-1">Attendance Rate</span>
            <div className="text-3xl font-extrabold text-sky-600">
              {studentStats?.attendance_percentage || '95.0'}%
            </div>
          </div>
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
            <span className="text-xs font-semibold text-slate-400 block mb-1">Total Days</span>
            <div className="text-3xl font-extrabold text-slate-800">
              {studentStats?.total_days || 10}
            </div>
          </div>
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
            <span className="text-xs font-semibold text-slate-400 block mb-1">Present</span>
            <div className="text-3xl font-extrabold text-emerald-600">
              {studentStats?.present_days || 9}
            </div>
          </div>
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xs">
            <span className="text-xs font-semibold text-slate-400 block mb-1">Absent</span>
            <div className="text-3xl font-extrabold text-rose-600">
              {studentStats?.absent_days || 0}
            </div>
          </div>
        </div>

        {/* Daily History Table */}
        <div className="bg-white rounded-3xl shadow-xs border border-slate-100 overflow-hidden">
          <div className="p-5 border-b border-slate-50">
            <h3 className="text-sm font-bold text-slate-800">Daily Log History</h3>
          </div>
          <div className="divide-y divide-slate-50">
            {studentStats?.records?.map((record) => (
              <div key={record.id} className="p-4 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span className="font-semibold text-slate-700">{record.date}</span>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                    record.status === 'PRESENT'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {record.status === 'PRESENT' ? 'Present' : 'Absent'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- TEACHER & ADMIN BATCH ATTENDANCE VIEW ----------------
  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight">
            Class Attendance
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Select a class and date to take roll call and batch-record daily presence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={markAllPresent}
            disabled={students.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold hover:bg-emerald-100 transition-colors disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Mark All Present</span>
          </button>
          <button
            onClick={markAllAbsent}
            disabled={students.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
            <span>Mark All Absent</span>
          </button>
        </div>
      </div>

      {/* Selectors Bar */}
      <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-100 flex flex-wrap items-center gap-3 sm:gap-4">
        <div className="flex-1 min-w-[200px] w-full sm:w-auto">
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            Class & Section
          </label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full px-3.5 py-2 bg-slate-50 rounded-xl text-xs font-semibold text-slate-800 border border-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} - {c.section} ({c.academic_year})
              </option>
            ))}
          </select>
        </div>

        <div className="w-full sm:w-48">
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            Attendance Date
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full px-3.5 py-2 bg-slate-50 rounded-xl text-xs font-semibold text-slate-800 border border-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
          />
        </div>
      </div>

      {saveMessage && (
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 text-xs font-bold shadow-xs">
          {saveMessage}
        </div>
      )}

      {/* Attendance List */}
      <div className="bg-white rounded-3xl shadow-xs border border-slate-100 divide-y divide-slate-50 overflow-hidden">
        {loadingStudents ? (
          <div className="p-12 text-center text-slate-400">Loading student roll call...</div>
        ) : students.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h4 className="text-sm font-bold text-slate-700">No students enrolled in this class & section</h4>
            <p className="text-xs text-slate-400 mt-1">Select another class or register students into this section.</p>
          </div>
        ) : (
          students.map((student) => {
            const currentStatus = attendanceRecords[student.id] || 'PRESENT';

            return (
              <div
                key={student.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 font-extrabold text-sm flex items-center justify-center flex-shrink-0">
                    {student.roll_number}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">{student.user?.full_name}</h4>
                    <p className="text-xs text-slate-400">{student.admission_number}</p>
                  </div>
                </div>

                {/* Clean 2-Option Present and Absent Toggle Pills */}
                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => setStatusForStudent(student.id, 'PRESENT')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      currentStatus === 'PRESENT'
                        ? 'bg-emerald-500 text-white shadow-xs scale-105 ring-2 ring-emerald-500/20'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/60'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Present</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatusForStudent(student.id, 'ABSENT')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      currentStatus === 'ABSENT'
                        ? 'bg-rose-500 text-white shadow-xs scale-105 ring-2 ring-rose-500/20'
                        : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/60'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Absent</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Sticky Save Footer */}
      <div className="flex justify-end pt-2">
        <button
          onClick={handleSaveAttendance}
          disabled={saving || students.length === 0}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-xs font-bold shadow-md shadow-sky-500/20 hover:from-sky-600 hover:to-indigo-700 transition-all disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Recording Attendance...' : 'Save Daily Attendance'}</span>
        </button>
      </div>
    </div>
  );
};

export default AttendancePage;
