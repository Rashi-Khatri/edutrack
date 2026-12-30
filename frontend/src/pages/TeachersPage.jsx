import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Trash2,
  Mail,
  Shield,
  CheckCircle2,
  XCircle,
  Search,
  Phone,
  MapPin,
  Pencil,
  UserCheck,
  UserX,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';
import Modal from '../components/Modal';

export const TeachersPage = () => {
  const { user } = useAuth();
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Active');

  // Add Teacher Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newContactNumber, setNewContactNumber] = useState('');
  const [newResidentialAddress, setNewResidentialAddress] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Edit Teacher Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editContactNumber, setEditContactNumber] = useState('');
  const [editResidentialAddress, setEditResidentialAddress] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editSubmitLoading, setEditSubmitLoading] = useState(false);
  const [editErrorMsg, setEditErrorMsg] = useState('');

  const fetchTeachers = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter === 'Active') {
        params.is_active = true;
      } else if (statusFilter === 'Inactive') {
        params.is_active = false;
      }

      const res = await apiClient.get('/users/teachers', { params });
      setTeachers(res.data);
    } catch (err) {
      console.error('Failed to load teachers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, [statusFilter]);

  const handleAddTeacher = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitLoading(true);

    try {
      await apiClient.post('/users/teachers', {
        full_name: newFullName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: 'TEACHER',
        contact_number: newContactNumber.trim() || null,
        residential_address: newResidentialAddress.trim() || null,
      });
      setIsAddModalOpen(false);
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setNewContactNumber('');
      setNewResidentialAddress('');
      fetchTeachers();
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Failed to add teacher');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleOpenEditModal = (teacher) => {
    setEditingTeacher(teacher);
    setEditFullName(teacher.full_name || '');
    setEditEmail(teacher.email || '');
    setEditContactNumber(teacher.contact_number || '');
    setEditResidentialAddress(teacher.residential_address || '');
    setEditIsActive(teacher.is_active !== false);
    setEditErrorMsg('');
    setIsEditModalOpen(true);
  };

  const handleUpdateTeacher = async (e) => {
    e.preventDefault();
    if (!editingTeacher) return;
    setEditErrorMsg('');
    setEditSubmitLoading(true);

    try {
      await apiClient.patch(`/users/teachers/${editingTeacher.id}`, {
        full_name: editFullName.trim(),
        email: editEmail.trim(),
        contact_number: editContactNumber.trim() || null,
        residential_address: editResidentialAddress.trim() || null,
        is_active: editIsActive,
      });
      setIsEditModalOpen(false);
      setEditingTeacher(null);
      fetchTeachers();
    } catch (err) {
      setEditErrorMsg(err.response?.data?.detail || 'Failed to update teacher');
    } finally {
      setEditSubmitLoading(false);
    }
  };

  const handleToggleTeacherActive = async (teacher) => {
    const action = teacher.is_active ? 'deactivate' : 'activate';
    if (!window.confirm(`Are you sure you want to ${action} ${teacher.full_name}?`)) {
      return;
    }

    try {
      await apiClient.patch(`/users/teachers/${teacher.id}`, {
        is_active: !teacher.is_active,
      });
      fetchTeachers();
    } catch (err) {
      alert(err.response?.data?.detail || `Failed to ${action} teacher`);
    }
  };

  const handleDeleteTeacher = async (teacherId, teacherEmail) => {
    if (!window.confirm(`Are you sure you want to permanently delete teacher ${teacherEmail}?`)) return;

    try {
      await apiClient.delete(`/users/${teacherId}`);
      setTeachers(teachers.filter((t) => t.id !== teacherId));
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete teacher');
    }
  };

  // Immediate filtering on teacher cards by name, email, or contact number
  const filteredTeachers = teachers.filter((teacher) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    const nameMatch = teacher.full_name?.toLowerCase().includes(q);
    const emailMatch = teacher.email?.toLowerCase().includes(q);
    const contactMatch = teacher.contact_number?.toLowerCase().includes(q);
    return nameMatch || emailMatch || contactMatch;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight">
            Faculty & Teachers
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Manage instructional staff and role access within your institute.
          </p>
        </div>

        {/* Admin only Add Teacher button */}
        {user?.role === 'ADMIN' && (
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-xs font-bold shadow-md shadow-sky-500/20 hover:from-sky-600 hover:to-indigo-700 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Teacher</span>
          </button>
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px] w-full sm:w-auto sm:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by teacher name, email, or contact..."
            className="w-full pl-10 pr-4 py-2.5 bg-white rounded-2xl text-xs md:text-sm text-slate-800 border border-slate-200 focus:outline-none focus:border-sky-500 transition-colors shadow-2xs"
          />
        </div>

        {/* Status Filter */}
        <div className="w-full sm:w-44">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white rounded-2xl text-xs md:text-sm font-semibold text-slate-700 border border-slate-200 focus:outline-none focus:border-sky-500 transition-colors shadow-2xs cursor-pointer"
          >
            <option value="Active">Active Faculty</option>
            <option value="Inactive">Inactive Faculty</option>
            <option value="All">All Faculty</option>
          </select>
        </div>

        {(search || statusFilter !== 'Active') && (
          <button
            onClick={() => {
              setSearch('');
              setStatusFilter('Active');
            }}
            className="px-3 py-2 text-xs font-bold text-sky-600 hover:text-sky-800 hover:bg-sky-50 rounded-xl transition-colors"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Teachers List Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-400">Loading faculty members...</div>
      ) : filteredTeachers.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-100">
          <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">No teachers found</h3>
          <p className="text-xs text-slate-400 mt-1">
            {search ? 'Try adjusting your search criteria.' : 'No faculty members matching the selected filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTeachers.map((teacher) => (
            <div
              key={teacher.id}
              className={`bg-white rounded-3xl p-6 shadow-xs border transition-shadow flex flex-col justify-between hover:shadow-md ${
                teacher.is_active ? 'border-slate-100' : 'border-rose-100 bg-slate-50/40'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div
                    className={`w-12 h-12 rounded-2xl font-extrabold text-base flex items-center justify-center ${
                      teacher.is_active
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {teacher.full_name?.charAt(0) || 'T'}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                      <Shield className="w-3 h-3 text-amber-600" />
                      <span>TEACHER</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-800">{teacher.full_name}</h3>
                </div>

                {/* Details: Email, Contact Number & Residential Address */}
                <div className="space-y-1.5 mt-2.5 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    <span className="truncate">{teacher.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-sky-500 flex-shrink-0" />
                    <span className="truncate font-medium">{teacher.contact_number || 'No contact number'}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                    <span className="line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                      {teacher.residential_address || 'No residential address'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Status & Actions */}
              <div className="mt-6 pt-4 border-t border-slate-50 flex items-center justify-between text-xs">
                {teacher.is_active ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Active</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-rose-500 font-bold">
                    <XCircle className="w-4 h-4" />
                    <span>Inactive</span>
                  </span>
                )}

                {user?.role === 'ADMIN' && (
                  <div className="inline-flex items-center gap-1">
                    {/* Toggle Active / Inactive */}
                    <button
                      onClick={() => handleToggleTeacherActive(teacher)}
                      title={teacher.is_active ? 'Deactivate Teacher' : 'Activate Teacher'}
                      className={`p-1.5 rounded-xl transition-colors ${
                        teacher.is_active
                          ? 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                          : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                      }`}
                    >
                      {teacher.is_active ? (
                        <UserX className="w-4 h-4" />
                      ) : (
                        <UserCheck className="w-4 h-4" />
                      )}
                    </button>

                    {/* Edit Teacher */}
                    <button
                      onClick={() => handleOpenEditModal(teacher)}
                      title="Edit Teacher"
                      className="p-1.5 rounded-xl text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    {/* Delete Teacher */}
                    <button
                      onClick={() => handleDeleteTeacher(teacher.id, teacher.email)}
                      title="Remove Teacher"
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Teacher Modal (Admin Only) */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add New Faculty / Teacher"
      >
        {errorMsg && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleAddTeacher} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              placeholder="e.g. Prof. Alan Turing"
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm font-medium border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="teacher@apex.edu"
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm font-medium border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm font-medium border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Contact Number
            </label>
            <input
              type="text"
              value={newContactNumber}
              onChange={(e) => setNewContactNumber(e.target.value)}
              placeholder="e.g., +91 98765 43210"
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm font-medium border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Residential Address
            </label>
            <textarea
              rows={2}
              value={newResidentialAddress}
              onChange={(e) => setNewResidentialAddress(e.target.value)}
              placeholder="e.g., 12, Green Park Avenue, Surat"
              className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm font-medium border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 resize-none"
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
              {submitLoading ? 'Saving...' : 'Add Teacher'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Teacher Modal (Admin Only) */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingTeacher(null);
        }}
        title={`Edit Teacher: ${editingTeacher?.full_name || ''}`}
      >
        {editErrorMsg && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold">
            {editErrorMsg}
          </div>
        )}

        <form onSubmit={handleUpdateTeacher} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={editFullName}
              onChange={(e) => setEditFullName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm font-medium border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm font-medium border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Contact Number
            </label>
            <input
              type="text"
              value={editContactNumber}
              onChange={(e) => setEditContactNumber(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm font-medium border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Residential Address
            </label>
            <textarea
              rows={2}
              value={editResidentialAddress}
              onChange={(e) => setEditResidentialAddress(e.target.value)}
              className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm font-medium border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
              Account Status
            </label>
            <select
              value={editIsActive ? 'true' : 'false'}
              onChange={(e) => setEditIsActive(e.target.value === 'true')}
              className="w-full px-4 py-2.5 bg-slate-50 rounded-2xl text-sm font-bold text-slate-700 border border-slate-200 focus:bg-white focus:outline-none focus:border-sky-500"
            >
              <option value="true">Active (Can Log In)</option>
              <option value="false">Inactive (Login Deactivated)</option>
            </select>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsEditModalOpen(false);
                setEditingTeacher(null);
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
    </div>
  );
};

export default TeachersPage;
