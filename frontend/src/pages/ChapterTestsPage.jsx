import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Edit3,
  Calendar,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Award,
  Save,
  ArrowLeft,
  ChevronRight,
  Layers,
  GraduationCap,
  Sparkles,
  Trash2,
  X,
  Loader2,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';
import Modal from '../components/Modal';

// Pastel palette accents for Subject Cards matching SchoolHub aesthetic
const PASTEL_ACCENTS = [
  {
    bg: 'bg-violet-50/70 border-violet-200/80 hover:border-violet-300',
    badge: 'bg-violet-100 text-violet-800 border-violet-200',
    iconBg: 'bg-violet-200/60 text-violet-700',
    btn: 'bg-violet-600 hover:bg-violet-700 text-white',
  },
  {
    bg: 'bg-amber-50/70 border-amber-200/80 hover:border-amber-300',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    iconBg: 'bg-amber-200/60 text-amber-700',
    btn: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  {
    bg: 'bg-sky-50/70 border-sky-200/80 hover:border-sky-300',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    iconBg: 'bg-sky-200/60 text-sky-700',
    btn: 'bg-sky-600 hover:bg-sky-700 text-white',
  },
  {
    bg: 'bg-emerald-50/70 border-emerald-200/80 hover:border-emerald-300',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    iconBg: 'bg-emerald-200/60 text-emerald-700',
    btn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  },
];

export const ChapterTestsPage = () => {
  const { user } = useAuth();
  const canManage = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  // Navigation & Hierarchy State
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(null); // When null -> Step 1 (Subjects list); When set -> Step 2 (Tests list)
  const [tests, setTests] = useState([]);
  const [studentsInClass, setStudentsInClass] = useState([]);

  // Loading States
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [loadingTests, setLoadingTests] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);

  // Student's own marks state
  const [myMarks, setMyMarks] = useState([]);
  const [selectedStudentSubject, setSelectedStudentSubject] = useState('All Subjects');

  // Modals
  const [isAddSubjectOpen, setIsAddSubjectOpen] = useState(false);
  const [isCreateTestOpen, setIsCreateTestOpen] = useState(false);
  const [selectedTestForMarks, setSelectedTestForMarks] = useState(null);
  const [testToDelete, setTestToDelete] = useState(null);

  // Add Subject Form
  const [newSubjectName, setNewSubjectName] = useState('');
  const [savingSubject, setSavingSubject] = useState(false);
  const [subjectError, setSubjectError] = useState('');

  // Create Test Form
  const [testTitle, setTestTitle] = useState('');
  const [chaptersCovered, setChaptersCovered] = useState('');
  const [maxMarks, setMaxMarks] = useState(100);
  const [testDate, setTestDate] = useState(new Date().toISOString().split('T')[0]);
  const [savingTest, setSavingTest] = useState(false);
  const [testError, setTestError] = useState('');

  // Marks Entry Form
  const [marksEntries, setMarksEntries] = useState({});
  const [marksRemarks, setMarksRemarks] = useState({});
  const [savingMarks, setSavingMarks] = useState(false);
  const [marksMessage, setMarksMessage] = useState('');

  // 1. Initial Load: Classes or Student Marks
  useEffect(() => {
    const init = async () => {
      setLoadingInitial(true);
      try {
        if (user?.role === 'STUDENT') {
          const res = await apiClient.get('/marks/my-marks');
          setMyMarks(res.data || []);
        } else {
          const classesRes = await apiClient.get('/classes');
          const loadedClasses = classesRes.data || [];
          setClasses(loadedClasses);
          if (loadedClasses.length > 0 && !selectedClassId) {
            setSelectedClassId(loadedClasses[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to load initial data:', err);
      } finally {
        setLoadingInitial(false);
      }
    };
    init();
  }, [user]);

  // Selected Class Object
  const selectedClass = useMemo(() => {
    return classes.find((c) => c.id === selectedClassId) || null;
  }, [classes, selectedClassId]);

  // 2. Load Subjects whenever selectedClassId changes
  const fetchSubjects = async (classId) => {
    if (!classId || user?.role === 'STUDENT') return;
    setLoadingSubjects(true);
    try {
      const res = await apiClient.get(`/subjects?class_id=${classId}`);
      setSubjects(res.data || []);
    } catch (err) {
      console.error('Failed to fetch subjects for class:', err);
      setSubjects([]);
    } finally {
      setLoadingSubjects(false);
    }
  };

  useEffect(() => {
    if (selectedClassId) {
      // Reset subject selection when changing class
      setSelectedSubject(null);
      fetchSubjects(selectedClassId);
    }
  }, [selectedClassId]);

  // 3. Load Tests & Students whenever selectedSubject changes
  const fetchTestsForSubject = async (classId, subjectId) => {
    if (!classId || !subjectId) return;
    setLoadingTests(true);
    try {
      const res = await apiClient.get(`/chapter-tests?class_id=${classId}&subject_id=${subjectId}`);
      setTests(res.data || []);
    } catch (err) {
      console.error('Failed to fetch tests for subject:', err);
      setTests([]);
    } finally {
      setLoadingTests(false);
    }
  };

  useEffect(() => {
    if (selectedClassId && selectedSubject) {
      fetchTestsForSubject(selectedClassId, selectedSubject.id);
    }
  }, [selectedClassId, selectedSubject]);

  // 4. Handle Add Subject
  const handleAddSubjectSubmit = async (e) => {
    e.preventDefault();
    if (!newSubjectName.trim()) {
      setSubjectError('Please enter a subject name.');
      return;
    }
    setSavingSubject(true);
    setSubjectError('');

    try {
      const res = await apiClient.post('/subjects', {
        class_id: selectedClassId,
        name: newSubjectName.trim(),
      });
      setSubjects((prev) => [...prev, res.data]);
      setIsAddSubjectOpen(false);
      setNewSubjectName('');
    } catch (err) {
      setSubjectError(err.response?.data?.detail || 'Failed to create subject.');
    } finally {
      setSavingSubject(false);
    }
  };

  // 5. Handle Create Test
  const handleCreateTestSubmit = async (e) => {
    e.preventDefault();
    if (!testTitle.trim()) {
      setTestError('Please provide a test title.');
      return;
    }
    setSavingTest(true);
    setTestError('');

    try {
      await apiClient.post('/chapter-tests', {
        class_id: selectedClassId,
        subject_id: selectedSubject.id,
        title: testTitle.trim(),
        chapters_covered: chaptersCovered.trim() || null,
        max_marks: parseFloat(maxMarks) || 100,
        test_date: testDate,
      });

      // Reload tests and subjects to refresh test count
      await fetchTestsForSubject(selectedClassId, selectedSubject.id);
      await fetchSubjects(selectedClassId);

      setIsCreateTestOpen(false);
      setTestTitle('');
      setChaptersCovered('');
      setMaxMarks(100);
    } catch (err) {
      setTestError(err.response?.data?.detail || 'Failed to create test.');
    } finally {
      setSavingTest(false);
    }
  };

  // 6. Handle Delete Test
  const handleDeleteTestConfirm = async () => {
    if (!testToDelete) return;
    try {
      await apiClient.delete(`/chapter-tests/${testToDelete.id}`);
      setTests((prev) => prev.filter((t) => t.id !== testToDelete.id));
      await fetchSubjects(selectedClassId);
      setTestToDelete(null);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete chapter test.');
    }
  };

  // 7. Open Marks Entry Modal
  const handleOpenMarksModal = async (test) => {
    setSelectedTestForMarks(test);
    setMarksMessage('');
    setLoadingStudents(true);

    try {
      // Fetch students strictly enrolled in this class_id and Active status
      const studentsRes = await apiClient.get(`/students?class_id=${selectedClassId}&status=Active&page_size=100`);
      const enrolled = (studentsRes.data?.items || []).filter(
        (s) => s.class_id === selectedClassId
      );

      // Sort students strictly by roll number ascending (natural numeric sort)
      enrolled.sort((a, b) => {
        const rollA = parseInt(a.roll_number, 10);
        const rollB = parseInt(b.roll_number, 10);
        if (!isNaN(rollA) && !isNaN(rollB)) {
          return rollA - rollB;
        }
        return (a.roll_number || '').localeCompare(b.roll_number || '', undefined, { numeric: true });
      });

      setStudentsInClass(enrolled);

      // Pre-fill existing marks
      const entries = {};
      const remarks = {};
      enrolled.forEach((s) => {
        entries[s.id] = '';
        remarks[s.id] = '';
      });

      // Fetch marks for this test or per student
      for (const student of enrolled) {
        try {
          const res = await apiClient.get(`/marks/student/${student.id}`);
          const match = (res.data || []).find((m) => m.test_id === test.id);
          if (match) {
            entries[student.id] = match.marks_obtained;
            remarks[student.id] = match.remarks || '';
          }
        } catch {
          // ignore individual fetch errors
        }
      }

      setMarksEntries(entries);
      setMarksRemarks(remarks);
    } catch (err) {
      console.error('Failed to load students for marks entry:', err);
    } finally {
      setLoadingStudents(false);
    }
  };

  // 8. Save Batch Marks
  const handleSaveBatchMarks = async () => {
    if (!selectedTestForMarks) return;
    setSavingMarks(true);
    setMarksMessage('');

    const payloadEntries = [];
    Object.keys(marksEntries).forEach((studentId) => {
      const val = marksEntries[studentId];
      if (val !== '' && !isNaN(val)) {
        payloadEntries.push({
          student_id: studentId,
          marks_obtained: parseFloat(val),
          remarks: marksRemarks[studentId] || null,
        });
      }
    });

    if (payloadEntries.length === 0) {
      setMarksMessage('Please enter marks for at least one student.');
      setSavingMarks(false);
      return;
    }

    try {
      await apiClient.post('/marks/batch', {
        test_id: selectedTestForMarks.id,
        entries: payloadEntries,
      });
      setMarksMessage('✅ Marks recorded successfully!');
      setTimeout(() => {
        setSelectedTestForMarks(null);
      }, 1000);
    } catch (err) {
      setMarksMessage(`❌ ${err.response?.data?.detail || 'Failed to save marks'}`);
    } finally {
      setSavingMarks(false);
    }
  };

  // Helper: Parse chapters covered into individual clean pills
  const parseChapterPills = (test) => {
    if (test.chapters_covered && test.chapters_covered.trim()) {
      return test.chapters_covered
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
    }
    return [test.chapter_number ? `Ch ${test.chapter_number}` : 'Assessment'];
  };

  // ---------------- STUDENT READ-ONLY VIEW ----------------
  if (user?.role === 'STUDENT') {
    // Extract distinct subjects for student filter
    const distinctSubjects = [
      'All Subjects',
      ...Array.from(new Set(myMarks.map((m) => m.subject_name).filter(Boolean))),
    ];

    const filteredMarks =
      selectedStudentSubject === 'All Subjects'
        ? myMarks
        : myMarks.filter((m) => m.subject_name === selectedStudentSubject);

    return (
      <div className="space-y-6 animate-fadeIn pb-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight">
                My Chapter Tests & Assessments
              </h2>
              <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-sky-700">
                {myMarks.length} Total Tests
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Your verified assessment scores, subject breakdown, and chapter-wise test records.
            </p>
          </div>
        </div>

        {/* Subject Filter Dropdown / Pill Bar */}
        {distinctSubjects.length > 1 && (
          <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-xs border border-slate-100 flex items-center gap-2 overflow-x-auto scrollbar-none">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1 whitespace-nowrap">
              Subject:
            </span>
            {distinctSubjects.map((subj) => {
              const active = selectedStudentSubject === subj;
              const count =
                subj === 'All Subjects'
                  ? myMarks.length
                  : myMarks.filter((m) => m.subject_name === subj).length;

              return (
                <button
                  key={subj}
                  onClick={() => setSelectedStudentSubject(subj)}
                  className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>{subj}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      active ? 'bg-slate-700 text-white' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {loadingInitial ? (
          <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
            <span className="text-xs font-bold">Loading your assessments...</span>
          </div>
        ) : filteredMarks.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-100 shadow-xs flex flex-col items-center justify-center space-y-3">
            <BookOpen className="w-12 h-12 text-slate-300 mb-1" />
            <h3 className="text-base font-bold text-slate-700">No Assessment Records Found</h3>
            <p className="text-xs text-slate-400 max-w-sm">
              {selectedStudentSubject !== 'All Subjects'
                ? `No tests recorded for ${selectedStudentSubject} yet.`
                : 'Check back once your teacher grades and publishes your test results.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMarks.map((mark) => {
              const chapterPills = parseChapterPills(mark);
              const subjectName = mark.subject_name || 'Subject Assessment';
              const maxScore = mark.max_marks || '100.00';
              const pct =
                mark.percentage ??
                (mark.max_marks
                  ? Math.round((Number(mark.marks_obtained) / Number(mark.max_marks)) * 100)
                  : null);
              const testDate = mark.test_date || mark.created_at?.split('T')[0];

              return (
                <div
                  key={mark.id}
                  className="bg-white rounded-3xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div>
                    {/* Top Row: Pastel Subject Badge + Chapters Covered Pills + Actual Test Date */}
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {/* Pastel Subject Badge */}
                        <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-sky-50 text-sky-800 border border-sky-200">
                          {subjectName}
                        </span>

                        {/* Chapters Covered Pills */}
                        {chapterPills.map((chap, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-violet-50 text-violet-800 border border-violet-200"
                          >
                            {chap}
                          </span>
                        ))}
                      </div>

                      {/* Actual Test Date */}
                      <div className="flex items-center gap-1 text-xs text-slate-400 font-medium whitespace-nowrap">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{testDate}</span>
                      </div>
                    </div>

                    {/* Test Title Prominently Right Above Score */}
                    <h3 className="text-base font-extrabold text-slate-800 mb-1 leading-snug">
                      {mark.test_title || 'Assessment Test'}
                    </h3>

                    {/* Score & Percentage */}
                    <div className="flex items-baseline gap-2 mb-2">
                      <div className="text-3xl font-extrabold text-slate-800 tracking-tight">
                        {mark.marks_obtained}
                        <span className="text-sm font-semibold text-slate-400 ml-1">
                          / {maxScore}
                        </span>
                      </div>
                      {pct !== null && (
                        <span className="px-2 py-0.5 rounded-lg text-xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {pct}%
                        </span>
                      )}
                    </div>

                    {mark.remarks && (
                      <div className="mt-3 p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-slate-600 italic">
                        "{mark.remarks}"
                      </div>
                    )}
                  </div>

                  <div className="mt-6 pt-3 border-t border-slate-50 flex items-center justify-between text-xs font-semibold text-emerald-600">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span>Graded & Verified</span>
                    </span>
                    {mark.subject_code && (
                      <span className="text-slate-400 font-medium text-[11px]">
                        Code: {mark.subject_code}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---------------- TEACHER & ADMIN HIERARCHY VIEW ----------------
  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ---------------- STEP 1: CLASS & SUBJECT SELECTION (DEFAULT VIEW) ---------------- */}
      {!selectedSubject ? (
        <>
          {/* Header & Controls Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight">
                Chapter Tests & Grading
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Select a class and subject to view assessments, create tests, and enter student marks.
              </p>
            </div>

            {/* Top-Right: + Add Subject Button */}
            {canManage && selectedClassId && (
              <button
                onClick={() => {
                  setSubjectError('');
                  setIsAddSubjectOpen(true);
                }}
                className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add Subject</span>
              </button>
            )}
          </div>

          {/* Class & Section Dropdown Bar */}
          <div className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 w-full md:w-auto">
              <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                CLASS & SECTION:
              </span>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full sm:w-72 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white transition-all cursor-pointer"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} - {cls.section} ({cls.academic_year})
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-sky-500" />
              <span>
                {selectedClass
                  ? `${selectedClass.name} - Section ${selectedClass.section}`
                  : 'Select Class'}{' '}
                • {subjects.length} Subjects Active
              </span>
            </div>
          </div>

          {/* Subjects Grid */}
          {loadingSubjects ? (
            <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
              <span className="text-xs font-bold">Loading subjects for class...</span>
            </div>
          ) : subjects.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-100 shadow-xs flex flex-col items-center justify-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-500 mb-1">
                <BookOpen className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-800">No Subjects Created for This Class</h3>
              <p className="text-xs text-slate-400 max-w-sm">
                Add subjects (e.g. Mathematics, Physics, Chemistry) to start creating chapter tests and grading assessments.
              </p>
              {canManage && (
                <button
                  onClick={() => setIsAddSubjectOpen(true)}
                  className="mt-2 px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-md transition-all"
                >
                  + Add First Subject
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {subjects.map((subj, idx) => {
                const style = PASTEL_ACCENTS[idx % PASTEL_ACCENTS.length];
                const testsCount = subj.tests_count ?? 0;

                return (
                  <div
                    key={subj.id}
                    onClick={() => setSelectedSubject(subj)}
                    className={`rounded-3xl p-6 border transition-all duration-200 cursor-pointer flex flex-col justify-between hover:shadow-md hover:scale-[1.01] ${style.bg}`}
                  >
                    <div>
                      {/* Top Icon */}
                      <div className="flex items-center justify-end mb-4">
                        <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${style.iconBg}`}>
                          <BookOpen className="w-4 h-4" />
                        </div>
                      </div>

                      {/* Subject Name */}
                      <h3 className="text-lg font-extrabold text-slate-800 tracking-tight mb-1">
                        {subj.name}
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">
                        {selectedClass ? `${selectedClass.name} - ${selectedClass.section}` : ''}
                      </p>
                    </div>

                    {/* Footer: Total Tests & Action */}
                    <div className="mt-6 pt-4 border-t border-slate-200/50 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <Layers className="w-3.5 h-3.5 text-slate-500" />
                        <span>
                          {testsCount} {testsCount === 1 ? 'Test Conducted' : 'Tests Conducted'}
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:underline">
                        <span>View Tests</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* ---------------- STEP 2: INSIDE A SUBJECT (TESTS VIEW — SINGLE & MULTI-CHAPTER) ---------------- */
        <>
          {/* Breadcrumb Navigation & Top Action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSelectedSubject(null)}
                className="p-2 rounded-2xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 transition-colors shadow-2xs"
                title="Back to Subjects"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <span>{selectedClass ? `${selectedClass.name} - Section ${selectedClass.section}` : 'Class'}</span>
                  <span>›</span>
                  <span className="text-slate-700">{selectedSubject.name}</span>
                  <span className="px-2 py-0.2 rounded-full text-[10px] bg-sky-100 text-sky-700 font-extrabold">
                    {selectedSubject.code}
                  </span>
                </div>
                <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight mt-0.5">
                  {selectedSubject.name} — Assessments & Tests
                </h2>
              </div>
            </div>

            {/* Top-Right: + Create Test for This Subject */}
            {canManage && (
              <button
                onClick={() => {
                  setTestError('');
                  setIsCreateTestOpen(true);
                }}
                className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md transition-all active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>+ Create Test</span>
              </button>
            )}
          </div>

          {/* Tests List */}
          {loadingTests ? (
            <div className="p-12 text-center text-slate-400 flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-sky-500" />
              <span className="text-xs font-bold">Loading assessments for {selectedSubject.name}...</span>
            </div>
          ) : tests.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-100 shadow-xs flex flex-col items-center justify-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-sky-50 flex items-center justify-center text-sky-500 mb-1">
                <BookOpen className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-800">
                No Tests Created for {selectedSubject.name} Yet
              </h3>
              <p className="text-xs text-slate-400 max-w-sm">
                Create a single or multi-chapter assessment to grade students in this class.
              </p>
              {canManage && (
                <button
                  onClick={() => setIsCreateTestOpen(true)}
                  className="mt-2 px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-md transition-all"
                >
                  + Create First Test
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {tests.map((test) => {
                const chapterPills = parseChapterPills(test);

                return (
                  <div
                    key={test.id}
                    className="bg-white rounded-3xl p-6 shadow-xs border border-slate-100 flex flex-col justify-between hover:shadow-md transition-shadow duration-200"
                  >
                    <div>
                      {/* Top Chapter Pills & Date */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {chapterPills.map((chap, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-violet-50 text-violet-800 border border-violet-200"
                            >
                              {chap}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium whitespace-nowrap">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{test.test_date}</span>
                        </div>
                      </div>

                      {/* Test Title */}
                      <h3 className="text-base font-extrabold text-slate-800 mb-2 leading-snug">
                        {test.title}
                      </h3>

                      <p className="text-xs text-slate-500 font-medium">
                        Maximum Marks: <strong className="text-slate-800">{test.max_marks}</strong>
                      </p>
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleOpenMarksModal(test)}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold transition-colors border border-sky-100"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Enter / Edit Marks</span>
                      </button>

                      {canManage && (
                        <button
                          onClick={() => setTestToDelete(test)}
                          className="p-2 rounded-2xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete Assessment"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ----------------- MODAL: + ADD SUBJECT ----------------- */}
      <Modal
        isOpen={isAddSubjectOpen}
        onClose={() => !savingSubject && setIsAddSubjectOpen(false)}
        title="Add New Subject"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddSubjectSubmit} className="space-y-4">
          {subjectError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {subjectError}
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-100 text-xs font-bold text-sky-800">
            Assigned Class:{' '}
            <span className="text-slate-800">
              {selectedClass ? `${selectedClass.name} - Section ${selectedClass.section}` : ''}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              SUBJECT NAME <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              placeholder="e.g., Organic Chemistry"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white transition-all"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={savingSubject}
              onClick={() => setIsAddSubjectOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSubject}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {savingSubject ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Adding Subject...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Subject</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* ----------------- MODAL: + CREATE TEST ----------------- */}
      <Modal
        isOpen={isCreateTestOpen}
        onClose={() => !savingTest && setIsCreateTestOpen(false)}
        title={`Create Assessment — ${selectedSubject?.name || 'Subject'}`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateTestSubmit} className="space-y-4">
          {testError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {testError}
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-between text-xs font-bold text-sky-800">
            <span>
              Class: {selectedClass ? `${selectedClass.name} - ${selectedClass.section}` : ''}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-sky-200 text-sky-900 font-extrabold text-[11px]">
              {selectedSubject?.code}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              TEST TITLE <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={testTitle}
              onChange={(e) => setTestTitle(e.target.value)}
              placeholder="e.g., Unit Test 1: Algebra & Polynomials or Chapter 4 Test"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white transition-all"
            />
          </div>

          {/* Chapters Covered (Supporting single or combined multi-chapter like Ch 1, Ch 2, Ch 3) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              CHAPTERS COVERED (SINGLE OR MULTI-CHAPTER)
            </label>
            <input
              type="text"
              value={chaptersCovered}
              onChange={(e) => setChaptersCovered(e.target.value)}
              placeholder="e.g., Ch 1, Ch 2, Ch 3 or 1, 2, 3"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white transition-all"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Supports comma-separated chapters to render clean individual pills on assessment cards.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                MAXIMUM MARKS <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                step="0.5"
                required
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                TEST DATE <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white transition-all"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={savingTest}
              onClick={() => setIsCreateTestOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingTest}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 active:scale-95 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {savingTest ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Publishing Test...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Create Assessment</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* ----------------- MODAL: ENTER / EDIT MARKS ----------------- */}
      <Modal
        isOpen={!!selectedTestForMarks}
        onClose={() => !savingMarks && setSelectedTestForMarks(null)}
        title={`Enter Marks: ${selectedTestForMarks?.title || ''}`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          {/* Header Info */}
          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-sky-900">
              Class: {selectedClass ? `${selectedClass.name} - Section ${selectedClass.section}` : ''}
            </span>
            <span className="font-extrabold text-slate-800">
              Maximum Marks: {selectedTestForMarks?.max_marks}
            </span>
          </div>

          {marksMessage && (
            <div
              className={`p-3 rounded-2xl text-xs font-bold border ${
                marksMessage.startsWith('✅')
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {marksMessage}
            </div>
          )}

          {/* Students List for Selected Class Only */}
          {loadingStudents ? (
            <div className="p-8 text-center text-slate-400 flex flex-col items-center gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-sky-500" />
              <span className="text-xs font-bold">Loading enrolled students in this class...</span>
            </div>
          ) : studentsInClass.length === 0 ? (
            <div className="p-8 text-center border border-slate-100 rounded-2xl bg-slate-50">
              <p className="text-xs font-bold text-slate-600">
                No students enrolled in {selectedClass ? `${selectedClass.name} - ${selectedClass.section}` : 'this class'}.
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Please register students into this class & section from the Student Directory first.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
              {studentsInClass.map((student) => {
                const studentName = student.full_name || student.user?.full_name || 'Student';
                const markVal = marksEntries[student.id] ?? '';
                const remarkVal = marksRemarks[student.id] ?? '';

                return (
                  <div
                    key={student.id}
                    className="p-3.5 rounded-2xl bg-slate-50/80 hover:bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-[190px] flex items-center gap-3">
                      {/* Pastel Roll Number Badge */}
                      <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-extrabold text-xs shrink-0 shadow-2xs">
                        #{student.roll_number || '•'}
                      </div>
                      <div>
                        {/* Student Full Name in Bold Dark Text on First Line */}
                        <div className="text-sm font-extrabold text-slate-800 leading-snug">
                          {studentName}
                        </div>
                        {/* Roll Number & Admission Number in Smaller Muted Text Right Below */}
                        <div className="text-xs font-semibold text-slate-400 mt-0.5 flex items-center gap-1.5">
                          <span className="text-slate-600 font-bold">Roll: {student.roll_number}</span>
                          <span>•</span>
                          <span>Adm: {student.admission_number}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 w-full sm:w-auto">
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          max={selectedTestForMarks?.max_marks}
                          step="0.5"
                          value={markVal}
                          onChange={(e) =>
                            setMarksEntries({ ...marksEntries, [student.id]: e.target.value })
                          }
                          placeholder="Marks"
                          className="w-24 px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 text-center focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-transparent transition-all"
                        />
                      </div>
                      <span className="text-xs font-bold text-slate-400 whitespace-nowrap">
                        / {selectedTestForMarks?.max_marks}
                      </span>

                      <input
                        type="text"
                        value={remarkVal}
                        onChange={(e) =>
                          setMarksRemarks({ ...marksRemarks, [student.id]: e.target.value })
                        }
                        placeholder="Remarks (optional)"
                        className="flex-1 sm:w-48 px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:border-transparent transition-all"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Modal Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={savingMarks}
              onClick={() => setSelectedTestForMarks(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savingMarks || studentsInClass.length === 0}
              onClick={handleSaveBatchMarks}
              className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {savingMarks ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving Marks...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Marks</span>
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* ----------------- MODAL: DELETE TEST CONFIRMATION ----------------- */}
      <Modal
        isOpen={!!testToDelete}
        onClose={() => setTestToDelete(null)}
        title="Delete Assessment"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Are you sure you want to delete test <strong className="text-slate-800">"{testToDelete?.title}"</strong>?
          </p>
          <p className="text-xs text-rose-500 font-semibold">
            All recorded marks for this test will be removed permanently.
          </p>
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setTestToDelete(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteTestConfirm}
              className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-md"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ChapterTestsPage;
