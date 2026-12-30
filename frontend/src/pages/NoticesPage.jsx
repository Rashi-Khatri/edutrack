import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  Calendar,
  AlertTriangle,
  Plus,
  Trash2,
  Search,
  Filter,
  CheckCircle2,
  User,
  X,
  Megaphone,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';
import Modal from '../components/Modal';

const CATEGORIES = ['All', 'Exams', 'Events', 'Academics', 'General'];

export const NoticesPage = () => {
  const { user } = useAuth();
  const canManage = user?.role === 'ADMIN' || user?.role === 'TEACHER';

  // Notices state
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filtering state
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Publish Modal state
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('General');
  const [formIsImportant, setFormIsImportant] = useState(false);
  const [formContent, setFormContent] = useState('');

  // Delete Confirmation Modal state
  const [noticeToDelete, setNoticeToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Fetch notices from backend
  const fetchNotices = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/notices');
      setNotices(res.data);
    } catch (err) {
      console.error('Error fetching notices:', err);
      setError(err.response?.data?.detail || 'Failed to load institute announcements.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  // Filtered and searched notices
  const filteredNotices = useMemo(() => {
    return notices.filter((notice) => {
      const matchesCategory =
        selectedCategory === 'All' ||
        notice.category?.toLowerCase() === selectedCategory.toLowerCase();

      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        notice.title?.toLowerCase().includes(q) ||
        notice.content?.toLowerCase().includes(q) ||
        notice.created_by_name?.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });
  }, [notices, selectedCategory, searchTerm]);

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts = { All: notices.length, Exams: 0, Events: 0, Academics: 0, General: 0 };
    notices.forEach((n) => {
      const cat = n.category;
      if (counts[cat] !== undefined) {
        counts[cat] += 1;
      } else {
        counts.General += 1;
      }
    });
    return counts;
  }, [notices]);

  // Open Publish Modal
  const handleOpenPublishModal = () => {
    setFormTitle('');
    setFormCategory('General');
    setFormIsImportant(false);
    setFormContent('');
    setPublishError('');
    setIsPublishModalOpen(true);
  };

  // Submit Publish Notice
  const handlePublishSubmit = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setPublishError('Please enter a notice title.');
      return;
    }
    if (!formContent.trim()) {
      setPublishError('Please provide announcement content.');
      return;
    }

    setIsPublishing(true);
    setPublishError('');

    try {
      const res = await apiClient.post('/notices', {
        title: formTitle.trim(),
        content: formContent.trim(),
        category: formCategory,
        is_important: formIsImportant,
      });

      // Add newly published notice to front of the feed
      setNotices((prev) => [res.data, ...prev]);
      setIsPublishModalOpen(false);
    } catch (err) {
      console.error('Error publishing notice:', err);
      setPublishError(err.response?.data?.detail || 'Failed to publish notice. Please try again.');
    } finally {
      setIsPublishing(false);
    }
  };

  // Submit Delete Notice
  const handleDeleteConfirm = async () => {
    if (!noticeToDelete) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      await apiClient.delete(`/notices/${noticeToDelete.id}`);
      setNotices((prev) => prev.filter((n) => n.id !== noticeToDelete.id));
      setNoticeToDelete(null);
    } catch (err) {
      console.error('Error deleting notice:', err);
      setDeleteError(err.response?.data?.detail || 'Failed to delete notice. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Format date helper
  const formatDate = (isoString) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoString.substring(0, 10);
    }
  };

  // Category badge color helper
  const getCategoryBadgeClass = (category) => {
    switch (category?.toLowerCase()) {
      case 'exams':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'events':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'academics':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'general':
      default:
        return 'bg-amber-50 text-amber-800 border-amber-200';
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ----------------- PAGE HEADER ----------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight">
              Institute Notices & Announcements
            </h2>
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-sky-700">
              {notices.length} Total
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Official communication bulletin for students, parents, and faculty.
          </p>
        </div>

        {/* Top-Right Action: Visible ONLY to Admin and Teacher */}
        {canManage && (
          <button
            onClick={handleOpenPublishModal}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-md hover:shadow-lg transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>+ Publish New Notice</span>
          </button>
        )}
      </div>

      {/* ----------------- SEARCH & CATEGORY TOOLBAR ----------------- */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 justify-between">
          {/* Search bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by title, keyword, or author..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              const count = categoryCounts[cat] || 0;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>{cat === 'All' ? 'All Notices' : cat}</span>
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
        </div>
      </div>

      {/* ----------------- ERROR BANNER ----------------- */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={fetchNotices}
            className="text-xs font-bold underline hover:no-underline ml-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* ----------------- LOADING SKELETON ----------------- */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white rounded-3xl p-6 border border-slate-100 animate-pulse space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="h-5 w-24 bg-slate-200 rounded-lg"></div>
                <div className="h-4 w-28 bg-slate-200 rounded-lg"></div>
              </div>
              <div className="h-6 w-3/4 bg-slate-200 rounded-lg"></div>
              <div className="h-4 w-full bg-slate-100 rounded-lg"></div>
              <div className="h-4 w-2/3 bg-slate-100 rounded-lg"></div>
            </div>
          ))}
        </div>
      ) : filteredNotices.length === 0 ? (
        /* ----------------- EMPTY STATE ----------------- */
        <div className="bg-white rounded-3xl p-10 text-center border border-slate-100 shadow-xs flex flex-col items-center justify-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-sky-50 flex items-center justify-center text-sky-500 mb-1">
            <Bell className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-800">No Announcements Found</h3>
          <p className="text-xs text-slate-400 max-w-sm">
            {searchTerm || selectedCategory !== 'All'
              ? 'No notices match your active filters or search terms. Try clearing your search.'
              : 'There are currently no announcements published for this institute.'}
          </p>
          {(searchTerm || selectedCategory !== 'All') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedCategory('All');
              }}
              className="text-xs font-bold text-sky-600 hover:text-sky-700 hover:underline pt-2"
            >
              Clear filters
            </button>
          )}
          {canManage && !searchTerm && selectedCategory === 'All' && (
            <button
              onClick={handleOpenPublishModal}
              className="mt-3 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs"
            >
              + Publish First Notice
            </button>
          )}
        </div>
      ) : (
        /* ----------------- NOTICES FEED ----------------- */
        <div className="space-y-4">
          {filteredNotices.map((notice) => {
            const isImportant = notice.is_important;
            return (
              <div
                key={notice.id}
                className={`rounded-3xl p-6 transition-all duration-200 ${
                  isImportant
                    ? 'bg-gradient-to-br from-amber-50/50 via-white to-white border-2 border-amber-300/80 shadow-xs hover:shadow-md'
                    : 'bg-white border border-slate-100 shadow-xs hover:shadow-md'
                }`}
              >
                {/* Notice Top Meta Row */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Category pill */}
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border ${getCategoryBadgeClass(
                        notice.category
                      )}`}
                    >
                      {notice.category || 'General'}
                    </span>

                    {/* Important badge */}
                    {isImportant && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-900 bg-amber-100 px-3 py-1 rounded-full border border-amber-300 shadow-2xs">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        <span>Important Notice</span>
                      </span>
                    )}
                  </div>

                  {/* Actions / Meta */}
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{formatDate(notice.created_at)}</span>
                    </div>

                    {/* Subtle Trash Icon: Visible ONLY to Admin and Teacher */}
                    {canManage && (
                      <button
                        onClick={() => setNoticeToDelete(notice)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Delete Announcement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Notice Headline / Title */}
                <h3 className="text-base sm:text-lg font-bold text-slate-800 mb-2 leading-snug">
                  {notice.title}
                </h3>

                {/* Notice Body */}
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line mb-4">
                  {notice.content}
                </p>

                {/* Author Footer */}
                <div className="pt-3 border-t border-slate-100/80 flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      Posted by <strong className="text-slate-700">{notice.created_by_name || 'Institute Administration'}</strong>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ----------------- MODAL: + PUBLISH NEW NOTICE ----------------- */}
      <Modal
        isOpen={isPublishModalOpen}
        onClose={() => !isPublishing && setIsPublishModalOpen(false)}
        title="Publish New Notice"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handlePublishSubmit} className="space-y-4">
          {publishError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {publishError}
            </div>
          )}

          {/* Notice Title */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              NOTICE TITLE <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g., Term 1 Examination Schedules & Guidelines"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white transition-all font-medium"
            />
          </div>

          {/* Category Dropdown */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              CATEGORY <span className="text-rose-500">*</span>
            </label>
            <select
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white transition-all font-medium"
            >
              <option value="Exams">Exams</option>
              <option value="Events">Events</option>
              <option value="Academics">Academics</option>
              <option value="General">General</option>
            </select>
          </div>

          {/* Mark as Important Checkbox / Toggle */}
          <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex items-start gap-3">
            <input
              id="is_important_checkbox"
              type="checkbox"
              checked={formIsImportant}
              onChange={(e) => setFormIsImportant(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded text-amber-600 focus:ring-amber-500 border-amber-300 accent-amber-500 cursor-pointer"
            />
            <label htmlFor="is_important_checkbox" className="cursor-pointer select-none">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>Mark as Important Announcement</span>
              </div>
              <p className="text-[11px] text-amber-800/80 mt-0.5">
                Displays the prominent yellow ⚠️ Important badge and highlights the notice on all student, teacher, and admin boards.
              </p>
            </label>
          </div>

          {/* Message / Description */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              MESSAGE / DESCRIPTION <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={5}
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              placeholder="Provide detailed information regarding the assessment syllabus, schedule, venues, or instructions..."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 focus:bg-white transition-all font-medium leading-relaxed"
            ></textarea>
          </div>

          {/* Modal Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isPublishing}
              onClick={() => setIsPublishModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPublishing}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {isPublishing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Publishing...</span>
                </>
              ) : (
                <>
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Publish Notice</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* ----------------- MODAL: DELETE NOTICE CONFIRMATION ----------------- */}
      <Modal
        isOpen={!!noticeToDelete}
        onClose={() => !isDeleting && setNoticeToDelete(null)}
        title="Delete Announcement"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          {deleteError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {deleteError}
            </div>
          )}

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Are you sure you want to permanently delete this notice:{' '}
            <strong className="text-slate-800">"{noticeToDelete?.title}"</strong>?
          </p>
          <p className="text-xs text-rose-500 font-semibold">
            This action cannot be undone and will immediately remove the notice from all dashboards.
          </p>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setNoticeToDelete(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleDeleteConfirm}
              className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 active:scale-95 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Confirm Delete</span>
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default NoticesPage;
