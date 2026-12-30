import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Plus,
  Trash2,
  Eye,
  Pencil,
  UserMinus,
  RotateCcw,
  Search,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  Calendar,
  Phone,
  MapPin,
  Filter,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';
import Modal from '../components/Modal';

export const StudentsPage = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [pageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('Active');
  const [loading, setLoading] = useState(true);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);

  // Edit Student Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editAdmissionNumber, setEditAdmissionNumber] = useState('');
  const [editRollNumber, setEditRollNumber] = useState('');
  const [editAdmissionDate, setEditAdmissionDate] = useState('');
  const [editDateOfBirth, setEditDateOfBirth] = useState('');
  const [editSelectedClassName, setEditSelectedClassName] = useState('');
  const [editSelectedSection, setEditSelectedSection] = useState('A');
  const [editSelectedSession, setEditSelectedSession] = useState('2026-2027');
  const [editClassId, setEditClassId] = useState('');
  const [editGender, setEditGender] = useState('Female');
  const [editFatherName, setEditFatherName] = useState('');
  const [editFatherContact, setEditFatherContact] = useState('');
  const [editMotherName, setEditMotherName] = useState('');
  const [editMotherContact, setEditMotherContact] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editStatus, setEditStatus] = useState('Active');
  const [editWithdrawalDate, setEditWithdrawalDate] = useState('');
  const [editWithdrawalReason, setEditWithdrawalReason] = useState('');
  const [editSubmitLoading, setEditSubmitLoading] = useState(false);
  const [editFormError, setEditFormError] = useState('');

  // Withdraw Modal
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawingStudent, setWithdrawingStudent] = useState(null);
  const [withdrawDate, setWithdrawDate] = useState(new Date().toISOString().split('T')[0]);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [withdrawSubmitLoading, setWithdrawSubmitLoading] = useState(false);
  const [withdrawError, setWithdrawError] = useState('');

  // New Student Form Fields
  const [selectedClassName, setSelectedClassName] = useState('');
  const [selectedSection, setSelectedSection] = useState('A');
  const [selectedSession, setSelectedSession] = useState('2026-2027');
  const [classId, setClassId] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [admissionDate, setAdmissionDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('Student@123');
  const [gender, setGender] = useState('Female');
  const [fatherName, setFatherName] = useState('');
  const [fatherContact, setFatherContact] = useState('');
  const [motherName, setMotherName] = useState('');
  const [motherContact, setMotherContact] = useState('');
  const [address, setAddress] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Helper to format dates cleanly as DD-MM-YYYY
  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return 'N/A';
    const clean = String(dateStr).split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d.padStart(2, '0')}-${m.padStart(2, '0')}-${y}`;
    }
    return dateStr;
  };

  // Add Class & Section Modal (Admin Only)
  const [isAddClassModalOpen, setIsAddClassModalOpen] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newSectionName, setNewSectionName] = useState('A');
  const [newAcademicYear, setNewAcademicYear] = useState('2026-2027');
  const [classSubmitLoading, setClassSubmitLoading] = useState(false);
  const [classFormError, setClassFormError] = useState('');

  // Distinct class names (e.g. Grade 9, Grade 10)
  const distinctClassNames = Array.from(new Set(classes.map((c) => c.name)));
  // Sections available for currently selected class name in Add Modal (clean section names only)
  const availableSections = Array.from(
    new Set(
      classes
        .filter((c) => c.name === selectedClassName)
        .map((c) => c.section.trim())
    )
  );
  const sectionsToDisplay = availableSections.length > 0 ? availableSections : ['A', 'B'];

  // Sections available for edit modal (clean section names only)
  const editAvailableSections = Array.from(
    new Set(
      classes
        .filter((c) => c.name === editSelectedClassName)
        .map((c) => c.section.trim())
    )
  );
  const editSectionsToDisplay = Array.from(
    new Set([...(editAvailableSections.length > 0 ? editAvailableSections : ['A', 'B']), editSelectedSection].filter(Boolean))
  );

  const fetchClasses = async () => {
    try {
      const res = await apiClient.get('/classes');
      setClasses(res.data);
      if (res.data.length > 0) {
        const distinct = Array.from(new Set(res.data.map((c) => c.name)));
        setSelectedClassName((prev) => (prev && distinct.includes(prev) ? prev : distinct[0]));
        const defaultName = selectedClassName || distinct[0];
        const matchingSecs = Array.from(new Set(res.data.filter((c) => c.name === defaultName).map((c) => c.section.trim())));
        setSelectedSection((prev) => (prev && matchingSecs.includes(prev) ? prev : (matchingSecs[0] || 'A')));
      }
    } catch (err) {
      console.error('Failed to load classes:', err);
    }
  };

  // Sync selectedSection when selectedClassName changes in Add Modal
  useEffect(() => {
    if (selectedClassName) {
      const matchingSecs = Array.from(
        new Set(classes.filter((c) => c.name === selectedClassName).map((c) => c.section.trim()))
      );
      if (matchingSecs.length > 0 && !matchingSecs.includes(selectedSection)) {
        setSelectedSection(matchingSecs[0]);
      }
    }
  }, [selectedClassName, classes]);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const params = { page, page_size: pageSize };
      if (search.trim()) params.search = search.trim();
      if (classFilter) params.class_id = classFilter;
      if (genderFilter) params.gender = genderFilter;

      if (statusFilter === 'Active') {
        params.status = 'Active';
      } else if (statusFilter === 'Withdrawn') {
        params.status = 'withdrawn_inactive';
      } else if (statusFilter === 'All') {
        params.status = 'All';
      }

      const res = await apiClient.get('/students', { params });
      setStudents(res.data.items);
      setTotal(res.data.total);
      setPages(res.data.pages);
    } catch (err) {
      console.error('Failed to load students:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClasses();
  }, []);

  useEffect(() => {
    fetchStudents();
  }, [page, search, classFilter, genderFilter, statusFilter]);

  const handleOpenAddModal = async () => {
    setFormError('');
    setAdmissionDate(new Date().toISOString().split('T')[0]);
    setDateOfBirth('');
    setIsAddModalOpen(true);

    try {
      const res = await apiClient.get('/students/next-admission-number');
      if (res.data?.next_admission_number) {
        setAdmissionNumber(res.data.next_admission_number);
      }
    } catch (err) {
      console.error('Failed to fetch next admission number:', err);
      // Client-side fallback if endpoint fails
      const year = new Date().getFullYear();
      const code = (user?.institute?.subdomain || user?.subdomain || 'APX').toUpperCase();
      let maxNum = -1;
      let prefix = `${code}-${year}-`;
      let padLen = 3;

      (students || []).forEach((s) => {
        const m = (s.admission_number || '').trim().match(/^(.*?)(\d+)$/);
        if (m) {
          const n = parseInt(m[2], 10);
          if (n > maxNum) {
            maxNum = n;
            prefix = m[1];
            padLen = m[2].length;
          }
        }
      });

      if (maxNum >= 0) {
        setAdmissionNumber(`${prefix}${String(maxNum + 1).padStart(padLen, '0')}`);
      } else {
        setAdmissionNumber(`${code}-${year}-001`);
      }
    }
  };

  const handleCreateStudent = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitLoading(true);

    try {
      const matchingClass = classes.find(
        (c) =>
          c.name.toLowerCase() === selectedClassName.toLowerCase() &&
          c.section.toLowerCase() === selectedSection.toLowerCase() &&
          c.academic_year === selectedSession
      );

      await apiClient.post('/students', {
        class_id: matchingClass?.id || null,
        class_name: selectedClassName,
        section: selectedSection,
        session: selectedSession,
        academic_year: selectedSession,
        admission_number: admissionNumber.trim(),
        roll_number: rollNumber.trim(),
        admission_date: admissionDate || null,
        date_of_birth: dateOfBirth || null,
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        gender: gender || 'Female',
        father_name: fatherName.trim() || null,
        father_contact: fatherContact.trim() || null,
        mother_name: motherName.trim() || null,
        mother_contact: motherContact.trim() || null,
        address: address.trim() || null,
      });

      setIsAddModalOpen(false);
      // Reset form
      setAdmissionNumber('');
      setRollNumber('');
      setAdmissionDate(new Date().toISOString().split('T')[0]);
      setDateOfBirth('');
      setFullName('');
      setEmail('');
      setGender('Female');
      setFatherName('');
      setFatherContact('');
      setMotherName('');
      setMotherContact('');
      setAddress('');
      setSelectedSession('2026-2027');
      await fetchClasses();
      await fetchStudents();
      await fetchStats();
    } catch (err) {
      setFormError(err.response?.data?.detail || 'Failed to create student');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleOpenEditModal = (student) => {
    setEditingStudent(student);
    setEditFullName(student.user?.full_name || '');
    setEditEmail(student.user?.email || '');
    setEditAdmissionNumber(student.admission_number || '');
    setEditRollNumber(student.roll_number || '');
    setEditAdmissionDate(student.admission_date || student.enrollment_date || '');
    setEditDateOfBirth(student.date_of_birth || '');
    setEditGender(student.gender || 'Female');
    setEditFatherName(student.father_name || '');
    setEditFatherContact(student.father_contact || '');
    setEditMotherName(student.mother_name || '');
    setEditMotherContact(student.mother_contact || '');
    setEditAddress(student.address || '');
    setEditStatus(student.status || 'Active');
    setEditWithdrawalDate(student.withdrawal_date || '');
    setEditWithdrawalReason(student.withdrawal_reason || '');

    if (student.class_) {
      setEditSelectedClassName(student.class_.name);
      setEditSelectedSection(student.class_.section);
      setEditSelectedSession(student.class_.academic_year || '2026-2027');
      setEditClassId(student.class_.id);
    } else if (classes.length > 0) {
      setEditSelectedClassName(classes[0].name);
      setEditSelectedSection(classes[0].section || 'A');
      setEditSelectedSession(classes[0].academic_year || '2026-2027');
      setEditClassId(classes[0].id);
    } else {
      setEditSelectedClassName('Grade 10');
      setEditSelectedSection('A');
      setEditSelectedSession('2026-2027');
    }

    setEditFormError('');
    setIsEditModalOpen(true);
  };

  const handleUpdateStudent = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    setEditFormError('');
    setEditSubmitLoading(true);

    try {
      const matchingClass = classes.find(
        (c) =>
          c.name.toLowerCase() === editSelectedClassName.toLowerCase() &&
          c.section.toLowerCase() === editSelectedSection.toLowerCase() &&
          c.academic_year === editSelectedSession
      );

      const payload = {
        full_name: editFullName.trim(),
        email: editEmail.trim(),
        admission_number: editAdmissionNumber.trim(),
        roll_number: editRollNumber.trim(),
        admission_date: editAdmissionDate || null,
        date_of_birth: editDateOfBirth || null,
        class_id: matchingClass?.id || null,
        class_name: editSelectedClassName,
        section: editSelectedSection,
        session: editSelectedSession,
        academic_year: editSelectedSession,
        gender: editGender,
        father_name: editFatherName.trim() || null,
        father_contact: editFatherContact.trim() || null,
        mother_name: editMotherName.trim() || null,
        mother_contact: editMotherContact.trim() || null,
        address: editAddress.trim() || null,
        status: editStatus,
        withdrawal_date: editStatus === 'Withdrawn' ? (editWithdrawalDate || null) : null,
        withdrawal_reason: editStatus === 'Withdrawn' ? (editWithdrawalReason.trim() || null) : null,
      };

      await apiClient.patch(`/students/${editingStudent.id}`, payload);
      setIsEditModalOpen(false);
      setEditingStudent(null);
      await fetchClasses();
      await fetchStudents();
      await fetchStats();
    } catch (err) {
      setEditFormError(err.response?.data?.detail || 'Failed to update student');
    } finally {
      setEditSubmitLoading(false);
    }
  };

  const handleOpenWithdrawModal = (student) => {
    setWithdrawingStudent(student);
    setWithdrawDate(new Date().toISOString().split('T')[0]);
    setWithdrawReason('');
    setWithdrawError('');
    setIsWithdrawModalOpen(true);
  };

  const handleConfirmWithdraw = async (e) => {
    e.preventDefault();
    if (!withdrawingStudent) return;
    setWithdrawSubmitLoading(true);
    setWithdrawError('');

    try {
      await apiClient.patch(`/students/${withdrawingStudent.id}`, {
        status: 'Withdrawn',
        withdrawal_date: withdrawDate || null,
        withdrawal_reason: withdrawReason.trim() || null,
      });
      setIsWithdrawModalOpen(false);
      setWithdrawingStudent(null);
      fetchStudents();
    } catch (err) {
      setWithdrawError(err.response?.data?.detail || 'Failed to withdraw student');
    } finally {
      setWithdrawSubmitLoading(false);
    }
  };

  const handleReactivateStudent = async (student) => {
    if (!window.confirm(`Re-activate ${student.user?.full_name || student.admission_number}? Their user login will be enabled again.`)) {
      return;
    }

    try {
      await apiClient.patch(`/students/${student.id}`, {
        status: 'Active',
        withdrawal_date: null,
        withdrawal_reason: null,
      });
      fetchStudents();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to re-activate student');
    }
  };

  const handleCreateClass = async (e) => {
    e.preventDefault();
    setClassFormError('');
    setClassSubmitLoading(true);

    try {
      const res = await apiClient.post('/classes', {
        name: newClassName.trim(),
        section: newSectionName.trim().toUpperCase(),
        academic_year: newAcademicYear.trim() || '2026-2027',
      });

      const resAll = await apiClient.get('/classes');
      setClasses(resAll.data);
      setSelectedClassName(res.data.name);
      setSelectedSection(res.data.section);
      setSelectedSession(res.data.academic_year);
      setClassId(res.data.id);
      setIsAddClassModalOpen(false);
      setNewClassName('');
      setNewSectionName('A');
      setNewAcademicYear('2026-2027');
    } catch (err) {
      setClassFormError(err.response?.data?.detail || 'Failed to create class section');
    } finally {
      setClassSubmitLoading(false);
    }
  };

  const handleDeleteStudent = async (studentId, admissionNo) => {
    if (!window.confirm(`Are you sure you want to permanently delete student ${admissionNo}? Note: To preserve academic history, use "Withdraw" instead.`)) return;

    try {
      await apiClient.delete(`/students/${studentId}`);
      fetchStudents();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete student');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight">
            Student Directory
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Showing <span className="font-bold text-slate-700">{total}</span> {statusFilter === 'Active' ? 'Active' : statusFilter === 'Withdrawn' ? 'Withdrawn / Inactive' : 'Total'} Students
          </p>
        </div>

        {user?.role === 'ADMIN' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsAddClassModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all shadow-2xs"
            >
              <Plus className="w-4 h-4 text-sky-600" />
              <span>Add Class / Section</span>
            </button>
            <button
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-xs font-bold shadow-md shadow-sky-500/20 hover:from-sky-600 hover:to-indigo-700 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Student</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter / Search Bar with Class, Gender & Status Dropdowns */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        {/* Search by name, roll, admission */}
        <div className="relative flex-1 min-w-[200px] w-full sm:w-auto sm:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, roll, admission..."
            className="w-full pl-10 pr-4 py-2.5 bg-white rounded-2xl text-xs md:text-sm text-slate-800 border border-slate-200 focus:outline-none focus:border-sky-500 transition-colors shadow-2xs"
          />
        </div>

        {/* Status Filter Dropdown */}
        <div className="w-full sm:w-44">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3.5 py-2.5 bg-white rounded-2xl text-xs md:text-sm font-semibold text-slate-700 border border-slate-200 focus:outline-none focus:border-sky-500 transition-colors shadow-2xs cursor-pointer"
          >
            <option value="Active">Active Students</option>
            <option value="Withdrawn">Withdrawn / Inactive</option>
            <option value="All">All Students</option>
          </select>
        </div>

        {/* Class Filter Dropdown (All Classes + Fetched Classes) */}
        <div className="w-full sm:w-44">
          <select
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3.5 py-2.5 bg-white rounded-2xl text-xs md:text-sm font-semibold text-slate-700 border border-slate-200 focus:outline-none focus:border-sky-500 transition-colors shadow-2xs cursor-pointer"
          >
            <option value="">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} - {c.section}
              </option>
            ))}
          </select>
        </div>

        {/* Gender Filter Dropdown */}
        <div className="w-full sm:w-36">
          <select
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3.5 py-2.5 bg-white rounded-2xl text-xs md:text-sm font-semibold text-slate-700 border border-slate-200 focus:outline-none focus:border-sky-500 transition-colors shadow-2xs cursor-pointer"
          >
            <option value="">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </div>

        {/* Active Filter Indicator / Reset */}
        {(classFilter || genderFilter || search || statusFilter !== 'Active') && (
          <button
            onClick={() => {
              setClassFilter('');
              setGenderFilter('');
              setStatusFilter('Active');
              setSearch('');
              setPage(1);
            }}
            className="px-3 py-2 text-xs font-bold text-sky-600 hover:text-sky-800 hover:bg-sky-50 rounded-xl transition-colors"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-3xl shadow-xs border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Student</th>
                <th className="px-6 py-4">Admission No</th>
                <th className="px-6 py-4">Class & Roll</th>
                <th className="px-6 py-4">Gender</th>
                <th className="px-6 py-4">Father & Mother Details</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    Loading directory...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    No students match your query.
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-2xl bg-purple-100 text-purple-700 font-bold text-xs flex items-center justify-center flex-shrink-0">
                          {student.user?.full_name?.charAt(0) || 'S'}
                        </div>
                        <div>
                          <div className="font-bold text-slate-800">{student.user?.full_name}</div>
                          <div className="text-xs text-slate-400">{student.user?.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-700">
                      {student.admission_number}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-100">
                        <span>{student.class_ ? `${student.class_.name}-${student.class_.section}` : 'N/A'}</span>
                        <span>• Roll #{student.roll_number}</span>
                      </span>
                    </td>
                    {/* Pastel Gender Badge */}
                    <td className="px-6 py-4">
                      {student.gender?.toLowerCase() === 'female' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FBCFE8]/70 text-pink-800 border border-pink-200 shadow-2xs">
                          <span>♀</span>
                          <span>Female</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#BAE6FD]/70 text-sky-800 border border-sky-200 shadow-2xs">
                          <span>♂</span>
                          <span>Male</span>
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-100">
                            Father
                          </span>
                          <span className="font-semibold text-slate-700">
                            {student.father_name || 'N/A'}
                          </span>
                          {student.father_contact && (
                            <span className="text-slate-400 text-[11px]">
                              ({student.father_contact})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-pink-50 text-pink-700 border border-pink-100">
                            Mother
                          </span>
                          <span className="font-semibold text-slate-700">
                            {student.mother_name || 'N/A'}
                          </span>
                          {student.mother_contact && (
                            <span className="text-slate-400 text-[11px]">
                              ({student.mother_contact})
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    {/* Status Column */}
                    <td className="px-6 py-4">
                      {student.status === 'Active' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          <span>Active</span>
                        </span>
                      ) : student.status === 'Withdrawn' ? (
                        <span
                          title={student.withdrawal_reason ? `Reason: ${student.withdrawal_reason}${student.withdrawal_date ? ` (${student.withdrawal_date})` : ''}` : 'Withdrawn from institute'}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs cursor-help"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                          <span>Withdrawn</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200 shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                          <span>Inactive</span>
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {/* View Profile */}
                        <button
                          onClick={() => setSelectedStudent(student)}
                          title="View Profile Details"
                          className="p-1.5 rounded-xl text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {user?.role === 'ADMIN' && (
                          <>
                            {/* Edit Details */}
                            <button
                              onClick={() => handleOpenEditModal(student)}
                              title="Edit Student Details"
                              className="p-1.5 rounded-xl text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            {/* Withdraw or Reactivate */}
                            {student.status === 'Active' ? (
                              <button
                                onClick={() => handleOpenWithdrawModal(student)}
                                title="Withdraw Student"
                                className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              >
                                <UserMinus className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleReactivateStudent(student)}
                                title="Reactivate Student"
                                className="p-1.5 rounded-xl text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                            )}

                            {/* Permanent Delete */}
                            <button
                              onClick={() => handleDeleteStudent(student.id, student.admission_number)}
                              title="Delete Student Permanently"
                              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {pages > 1 && (
          <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">
              Page <span className="font-bold text-slate-800">{page}</span> of {pages}
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Student Modal (Admin Only) */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Register New Student"
        maxWidth="max-w-xl"
      >
        {formError && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold">
            {formError}
          </div>
        )}

        <form onSubmit={handleCreateStudent} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. John Doe"
              className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-600 uppercase">
                  Class
                </label>
                {user?.role === 'ADMIN' && (
                  <button
                    type="button"
                    onClick={() => setIsAddClassModalOpen(true)}
                    className="text-[11px] font-bold text-sky-600 hover:text-sky-800 transition-colors"
                  >
                    + Add New
                  </button>
                )}
              </div>
              <select
                required
                value={selectedClassName}
                onChange={(e) => {
                  const newClass = e.target.value;
                  setSelectedClassName(newClass);
                  const matchingSecs = Array.from(
                    new Set(classes.filter((c) => c.name === newClass).map((c) => c.section.trim()))
                  );
                  setSelectedSection(matchingSecs[0] || 'A');
                }}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              >
                {distinctClassNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Section
              </label>
              <select
                required
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              >
                {sectionsToDisplay.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec.toLowerCase().startsWith('section') ? sec : `Section ${sec}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Session
              </label>
              <select
                required
                value={selectedSession}
                onChange={(e) => setSelectedSession(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              >
                <option value="2026-2027">2026-2027</option>
                <option value="2027-2028">2027-2028</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Admission Number
              </label>
              <input
                type="text"
                required
                value={admissionNumber}
                onChange={(e) => setAdmissionNumber(e.target.value)}
                placeholder="e.g. APX-2026-105"
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Roll Number
              </label>
              <input
                type="text"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. 105"
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Gender
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Date of Admission
              </label>
              <input
                type="date"
                required
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Date of Birth
              </label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Student Email (Login)
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@apex.edu"
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Initial Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* 2x2 Grid for Father & Mother Information */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
            <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-sky-500" />
              <span>Parent & Guardian Information</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Father Name
                </label>
                <input
                  type="text"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  placeholder="e.g. Robert Walker"
                  className="w-full px-3.5 py-2 bg-white rounded-xl text-xs md:text-sm border border-slate-200 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Father Contact Number
                </label>
                <input
                  type="text"
                  value={fatherContact}
                  onChange={(e) => setFatherContact(e.target.value)}
                  placeholder="+1-555-0101"
                  className="w-full px-3.5 py-2 bg-white rounded-xl text-xs md:text-sm border border-slate-200 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Mother Name
                </label>
                <input
                  type="text"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                  placeholder="e.g. Sarah Walker"
                  className="w-full px-3.5 py-2 bg-white rounded-xl text-xs md:text-sm border border-slate-200 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Mother Contact Number
                </label>
                <input
                  type="text"
                  value={motherContact}
                  onChange={(e) => setMotherContact(e.target.value)}
                  placeholder="+1-555-0111"
                  className="w-full px-3.5 py-2 bg-white rounded-xl text-xs md:text-sm border border-slate-200 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Residential Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 42 Elm Street, Springfield"
              className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitLoading}
              className="px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              {submitLoading ? 'Registering...' : 'Register Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Student Modal (Admin Only) */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingStudent(null);
        }}
        title={`Edit Student: ${editingStudent?.user?.full_name || ''}`}
        maxWidth="max-w-xl"
      >
        {editFormError && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold">
            {editFormError}
          </div>
        )}

        <form onSubmit={handleUpdateStudent} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={editFullName}
              onChange={(e) => setEditFullName(e.target.value)}
              className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Class
              </label>
              <select
                required
                value={editSelectedClassName}
                onChange={(e) => {
                  const newClass = e.target.value;
                  setEditSelectedClassName(newClass);
                  const matchingSecs = Array.from(
                    new Set(classes.filter((c) => c.name === newClass).map((c) => c.section.trim()))
                  );
                  setEditSelectedSection(matchingSecs[0] || 'A');
                }}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              >
                {distinctClassNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Section
              </label>
              <select
                required
                value={editSelectedSection}
                onChange={(e) => setEditSelectedSection(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              >
                {editSectionsToDisplay.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec.toLowerCase().startsWith('section') ? sec : `Section ${sec}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Session
              </label>
              <select
                required
                value={editSelectedSession}
                onChange={(e) => setEditSelectedSession(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              >
                <option value="2026-2027">2026-2027</option>
                <option value="2027-2028">2027-2028</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Admission Number
              </label>
              <input
                type="text"
                required
                value={editAdmissionNumber}
                onChange={(e) => setEditAdmissionNumber(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Roll Number
              </label>
              <input
                type="text"
                required
                value={editRollNumber}
                onChange={(e) => setEditRollNumber(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Gender
              </label>
              <select
                value={editGender}
                onChange={(e) => setEditGender(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Date of Admission
              </label>
              <input
                type="date"
                value={editAdmissionDate}
                onChange={(e) => setEditAdmissionDate(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Date of Birth
              </label>
              <input
                type="date"
                value={editDateOfBirth}
                onChange={(e) => setEditDateOfBirth(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Student Email (Login)
              </label>
              <input
                type="email"
                required
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Account Status
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-bold text-slate-700"
              >
                <option value="Active">Active (Can Log In)</option>
                <option value="Withdrawn">Withdrawn (Login Deactivated)</option>
                <option value="Inactive">Inactive (Login Deactivated)</option>
              </select>
            </div>
          </div>

          {/* Conditional Withdrawal Fields */}
          {editStatus === 'Withdrawn' && (
            <div className="p-3.5 bg-rose-50/70 border border-rose-100 rounded-2xl space-y-3">
              <div className="text-[11px] font-bold text-rose-800 uppercase tracking-wider flex items-center gap-1.5">
                <UserMinus className="w-3.5 h-3.5 text-rose-600" />
                <span>Withdrawal Details</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Withdrawal Date
                  </label>
                  <input
                    type="date"
                    value={editWithdrawalDate}
                    onChange={(e) => setEditWithdrawalDate(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white rounded-xl text-xs border border-slate-200 focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Reason for Withdrawal
                  </label>
                  <input
                    type="text"
                    value={editWithdrawalReason}
                    onChange={(e) => setEditWithdrawalReason(e.target.value)}
                    placeholder="e.g. Relocated to another city"
                    className="w-full px-3 py-1.5 bg-white rounded-xl text-xs border border-slate-200 focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Parents Information */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
            <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-sky-500" />
              <span>Parent & Guardian Information</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Father Name
                </label>
                <input
                  type="text"
                  value={editFatherName}
                  onChange={(e) => setEditFatherName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white rounded-xl text-xs md:text-sm border border-slate-200 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Father Contact Number
                </label>
                <input
                  type="text"
                  value={editFatherContact}
                  onChange={(e) => setEditFatherContact(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white rounded-xl text-xs md:text-sm border border-slate-200 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Mother Name
                </label>
                <input
                  type="text"
                  value={editMotherName}
                  onChange={(e) => setEditMotherName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white rounded-xl text-xs md:text-sm border border-slate-200 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Mother Contact Number
                </label>
                <input
                  type="text"
                  value={editMotherContact}
                  onChange={(e) => setEditMotherContact(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white rounded-xl text-xs md:text-sm border border-slate-200 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Residential Address
            </label>
            <input
              type="text"
              value={editAddress}
              onChange={(e) => setEditAddress(e.target.value)}
              className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsEditModalOpen(false);
                setEditingStudent(null);
              }}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editSubmitLoading}
              className="px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              {editSubmitLoading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Withdraw Student Confirmation Modal */}
      <Modal
        isOpen={isWithdrawModalOpen}
        onClose={() => {
          setIsWithdrawModalOpen(false);
          setWithdrawingStudent(null);
        }}
        title="Withdraw Student"
        maxWidth="max-w-md"
      >
        {withdrawError && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold">
            {withdrawError}
          </div>
        )}

        <form onSubmit={handleConfirmWithdraw} className="space-y-4">
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-2xl text-xs text-amber-800 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              <span>Mark Student as Withdrawn</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Withdrawing <strong>{withdrawingStudent?.user?.full_name}</strong> ({withdrawingStudent?.admission_number}) deactivates their portal login and excludes them from active attendance and test roll calls. All past marks and attendance history are safely preserved.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Withdrawal Date
            </label>
            <input
              type="date"
              required
              value={withdrawDate}
              onChange={(e) => setWithdrawDate(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Reason for Withdrawal
            </label>
            <textarea
              rows={3}
              value={withdrawReason}
              onChange={(e) => setWithdrawReason(e.target.value)}
              placeholder="e.g. Transferred to another school, relocated family, or personal reasons..."
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 resize-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsWithdrawModalOpen(false);
                setWithdrawingStudent(null);
              }}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={withdrawSubmitLoading}
              className="px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              {withdrawSubmitLoading ? 'Withdrawing...' : 'Confirm Withdrawal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Class & Section Modal (Admin Only) */}
      <Modal
        isOpen={isAddClassModalOpen}
        onClose={() => setIsAddClassModalOpen(false)}
        title="Create New Class & Section"
        maxWidth="max-w-md"
      >
        {classFormError && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold">
            {classFormError}
          </div>
        )}

        <form onSubmit={handleCreateClass} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Class / Grade Name
            </label>
            <input
              type="text"
              required
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="e.g. Grade 11 or Grade 10"
              className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Section Name
              </label>
              <input
                type="text"
                required
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                placeholder="e.g. A, B, C"
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-bold uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Session
              </label>
              <select
                required
                value={newAcademicYear}
                onChange={(e) => setNewAcademicYear(e.target.value)}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 font-semibold text-slate-700"
              >
                <option value="2026-2027">2026-2027</option>
                <option value="2027-2028">2027-2028</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddClassModalOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={classSubmitLoading}
              className="px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              {classSubmitLoading ? 'Creating...' : 'Create Class'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Student Details Inspection Modal */}
      <Modal
        isOpen={!!selectedStudent}
        onClose={() => setSelectedStudent(null)}
        title="Student Profile Details"
      >
        {selectedStudent && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-3xl bg-purple-100 text-purple-700 font-extrabold text-xl flex items-center justify-center">
                  {selectedStudent.user?.full_name?.charAt(0)}
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-800">{selectedStudent.user?.full_name}</h4>
                  <p className="text-xs text-slate-400">{selectedStudent.user?.email}</p>
                </div>
              </div>
              <div>
                {selectedStudent.status === 'Active' ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>Active</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                    <span>{selectedStudent.status || 'Withdrawn'}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold mb-0.5">Admission Number</span>
                <span className="font-extrabold text-slate-800 text-sm">{selectedStudent.admission_number}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold mb-0.5">Roll Number</span>
                <span className="font-extrabold text-slate-800 text-sm">{selectedStudent.roll_number}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold mb-0.5">Class & Section</span>
                <span className="font-bold text-slate-800">{selectedStudent.class_?.name} - {selectedStudent.class_?.section}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold mb-0.5">Gender</span>
                <span className="font-bold text-slate-800">
                  {selectedStudent.gender || 'Not specified'}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold mb-0.5">Date of Admission</span>
                <span className="font-bold text-slate-800">
                  {formatDateDisplay(selectedStudent.admission_date || selectedStudent.enrollment_date)}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold mb-0.5">Date of Birth</span>
                <span className="font-bold text-slate-800">
                  {formatDateDisplay(selectedStudent.date_of_birth)}
                </span>
              </div>
            </div>

            {selectedStudent.status === 'Withdrawn' && (
              <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-2xl text-xs text-rose-800 space-y-1">
                <div className="font-bold">Withdrawal Record:</div>
                <div className="text-[11px]">
                  <strong>Date:</strong> {selectedStudent.withdrawal_date || 'N/A'} • <strong>Reason:</strong> {selectedStudent.withdrawal_reason || 'None provided'}
                </div>
              </div>
            )}

            <div className="pt-2 text-xs space-y-3">
              <div className="p-3 bg-slate-50 rounded-2xl space-y-2">
                <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                  Parents & Guardians
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
                  <div className="p-2.5 bg-white rounded-xl border border-slate-100">
                    <div className="text-[10px] font-extrabold text-sky-600 uppercase">Father</div>
                    <div className="font-bold text-slate-800 text-sm mt-0.5">
                      {selectedStudent.father_name || 'Not recorded'}
                    </div>
                    <div className="text-slate-400 text-xs mt-1 flex items-center gap-1.5">
                      <Phone className="w-3 h-3 text-sky-500" />
                      <span>{selectedStudent.father_contact || 'No contact'}</span>
                    </div>
                  </div>
                  <div className="p-2.5 bg-white rounded-xl border border-slate-100">
                    <div className="text-[10px] font-extrabold text-pink-600 uppercase">Mother</div>
                    <div className="font-bold text-slate-800 text-sm mt-0.5">
                      {selectedStudent.mother_name || 'Not recorded'}
                    </div>
                    <div className="text-slate-400 text-xs mt-1 flex items-center gap-1.5">
                      <Phone className="w-3 h-3 text-pink-500" />
                      <span>{selectedStudent.mother_contact || 'No contact'}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-slate-600 px-1">
                <MapPin className="w-4 h-4 text-slate-400" />
                <span>Address: <strong className="text-slate-800">{selectedStudent.address || 'N/A'}</strong></span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default StudentsPage;
