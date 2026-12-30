import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  Download,
  Plus,
  Search,
  Filter,
  Trash2,
  Pencil,
  CheckCircle2,
  Clock,
  AlertTriangle,
  CreditCard,
  Calendar,
  Building2,
  Users,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  AlertCircle,
  FileText,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';
import Modal from '../components/Modal';
import FeeReceiptModal from '../components/FeeReceiptModal';

// Helper for Indian Rupee formatting (₹) with en-IN locale
const formatINR = (val, { decimals = 2, compact = false } = {}) => {
  const num = Number(val || 0);
  if (compact) {
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(1)}Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
    if (num >= 1000) return `₹${(num / 1000).toFixed(0)}k`;
    return `₹${num.toFixed(0)}`;
  }
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
};

export const FeesPage = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const isStudent = user?.role === 'STUDENT';

  // Fee Records & Stats state
  const [fees, setFees] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [pageSize] = useState(15);
  const [stats, setStats] = useState({
    total_amount: 0.0,
    total_tuition: 0.0,
    total_miscellaneous: 0.0,
    paid_amount: 0.0,
    pending_amount: 0.0,
    overdue_amount: 0.0,
    monthly_trend: [],
  });

  // Filters
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  // Aux state for dropdowns
  const [classes, setClasses] = useState([]);
  const [studentsList, setStudentsList] = useState([]);

  // Modals state
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
  const [editingFee, setEditingFee] = useState(null); // null = Add, obj = Edit
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [feeToDelete, setFeeToDelete] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState('');

  // Fee Receipt Modal state
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [feeForReceipt, setFeeForReceipt] = useState(null);

  const handleOpenReceiptModal = (fee) => {
    setFeeForReceipt(fee);
    setIsReceiptModalOpen(true);
  };

  // Form fields
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [formSession, setFormSession] = useState('2026-2027');
  const [formDueDate, setFormDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [formPaidDate, setFormPaidDate] = useState('');
  const [formTuitionFee, setFormTuitionFee] = useState('4500.00');
  const [formMiscFee, setFormMiscFee] = useState('500.00');
  const [formStatus, setFormStatus] = useState('Pending'); // 'Paid', 'Pending', 'Overdue'
  const [formPaymentMode, setFormPaymentMode] = useState('');
  const [formReferenceNo, setFormReferenceNo] = useState('');
  const [formReferenceDate, setFormReferenceDate] = useState('');
  const [formRemarks, setFormRemarks] = useState('');

  // Auto-calculated total
  const calculatedTotal = useMemo(() => {
    const t = parseFloat(formTuitionFee) || 0;
    const m = parseFloat(formMiscFee) || 0;
    return (t + m).toFixed(2);
  }, [formTuitionFee, formMiscFee]);

  // Selected student info readout
  const selectedStudentObj = useMemo(() => {
    return studentsList.find((s) => s.id === selectedStudentId) || null;
  }, [studentsList, selectedStudentId]);

  // Load classes & students for admin dropdowns
  useEffect(() => {
    if (!isAdmin) return;
    const loadMetadata = async () => {
      try {
        const [clsRes, stdRes] = await Promise.all([
          apiClient.get('/classes').catch(() => ({ data: [] })),
          apiClient.get('/students', { params: { page_size: 100, status: 'Active' } }).catch(() => ({ data: { items: [] } })),
        ]);
        setClasses(clsRes.data || []);
        setStudentsList(stdRes.data?.items || []);
      } catch (err) {
        console.error('Failed to load classes or students:', err);
      }
    };
    loadMetadata();
  }, [isAdmin]);

  // Fetch fees & stats
  const fetchFees = async () => {
    setLoading(true);
    try {
      const params = { page, page_size: pageSize };
      if (search.trim()) params.search = search.trim();
      if (classFilter) params.class_id = classFilter;
      if (statusFilter && statusFilter !== 'All') params.status = statusFilter;

      const res = await apiClient.get('/fees', { params });
      if (res.data) {
        setFees(res.data.items || []);
        setTotal(res.data.total || 0);
        setPages(res.data.pages || 1);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err) {
      console.error('Failed to fetch fees:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFees();
  }, [page, search, classFilter, statusFilter]);

  // Open Add Modal
  const handleOpenAddModal = () => {
    setEditingFee(null);
    setSelectedStudentId(studentsList[0]?.id || '');
    setFormSession('2026-2027');
    setFormDueDate(new Date().toISOString().split('T')[0]);
    setFormPaidDate('');
    setFormTuitionFee('4500.00');
    setFormMiscFee('500.00');
    setFormStatus('Pending');
    setFormPaymentMode('');
    setFormReferenceNo('');
    setFormReferenceDate('');
    setFormRemarks('');
    setModalError('');
    setIsAddEditModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (fee) => {
    setEditingFee(fee);
    setSelectedStudentId(fee.student_id);
    setFormSession(fee.session || '2026-2027');
    setFormDueDate(fee.due_date ? String(fee.due_date).split('T')[0] : '');
    setFormPaidDate(fee.paid_date ? String(fee.paid_date).split('T')[0] : '');
    setFormTuitionFee(fee.tuition_fee ? String(fee.tuition_fee) : '0.00');
    setFormMiscFee(fee.miscellaneous_fee ? String(fee.miscellaneous_fee) : '0.00');
    setFormStatus(fee.status || 'Pending');
    setFormPaymentMode(
      String(fee.status || '').toLowerCase() === 'paid'
        ? fee.payment_mode || 'Online Payment'
        : ''
    );
    setFormReferenceNo(
      String(fee.status || '').toLowerCase() === 'paid' ? fee.reference_no || '' : ''
    );
    setFormReferenceDate(
      fee.reference_date
        ? String(fee.reference_date).split('T')[0]
        : fee.paid_date
        ? String(fee.paid_date).split('T')[0]
        : ''
    );
    setFormRemarks(fee.remarks || '');
    setModalError('');
    setIsAddEditModalOpen(true);
  };

  // Save Add/Edit Fee
  const handleSubmitFee = async (e) => {
    e.preventDefault();
    setModalError('');
    setModalLoading(true);

    try {
      const tuition = parseFloat(formTuitionFee) || 0;
      const misc = parseFloat(formMiscFee) || 0;
      const tot = tuition + misc;

      if (!editingFee && !selectedStudentId) {
        setModalError('Please select a student');
        setModalLoading(false);
        return;
      }

      const isPaid = formStatus === 'Paid';
      const defaultToday = new Date().toISOString().split('T')[0];

      const payload = {
        session: formSession,
        due_date: formDueDate,
        paid_date: isPaid ? (formPaidDate || defaultToday) : null,
        tuition_fee: tuition,
        miscellaneous_fee: misc,
        total_amount: tot,
        status: formStatus,
        payment_mode: isPaid ? (formPaymentMode || 'Online Payment') : null,
        reference_no: isPaid ? (formReferenceNo.trim() || null) : null,
        reference_date: isPaid ? (formReferenceDate || formPaidDate || defaultToday) : null,
        remarks: formRemarks.trim() || null,
      };

      if (editingFee) {
        await apiClient.patch(`/fees/${editingFee.id}`, payload);
      } else {
        payload.student_id = selectedStudentId;
        await apiClient.post('/fees', payload);
      }

      setIsAddEditModalOpen(false);
      await fetchFees();
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Failed to save fee record');
    } finally {
      setModalLoading(false);
    }
  };

  // Open Delete Modal
  const handleOpenDeleteModal = (fee) => {
    setFeeToDelete(fee);
    setIsDeleteModalOpen(true);
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    if (!feeToDelete) return;
    setModalLoading(true);
    try {
      await apiClient.delete(`/fees/${feeToDelete.id}`);
      setIsDeleteModalOpen(false);
      setFeeToDelete(null);
      await fetchFees();
    } catch (err) {
      console.error('Failed to delete fee record:', err);
    } finally {
      setModalLoading(false);
    }
  };

  // Helper date formatter DD-MM-YYYY
  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return '—';
    const clean = String(dateStr).split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d.padStart(2, '0')}-${m.padStart(2, '0')}-${y}`;
    }
    return dateStr;
  };

  // Render Status Badge
  const renderStatusBadge = (status) => {
    const s = String(status || 'Pending').toLowerCase();
    if (s === 'paid') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          <span>Paid</span>
        </span>
      );
    } else if (s === 'overdue') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200/80">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
          <span>Overdue</span>
        </span>
      );
    } else {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200/80">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          <span>Pending</span>
        </span>
      );
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <IndianRupee className="w-5 h-5" />
            </div>
            <span>{isStudent ? 'My Fees & Payments' : 'Fees Collection'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {isStudent
              ? 'View your institutional fee invoices, payment receipts, and balance status'
              : 'Institutional fee invoicing, payment receipts, balance tracking, and revenue trends'}
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs sm:text-sm font-bold shadow-md shadow-amber-500/20 transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Fee Record</span>
          </button>
        )}
      </div>

      {/* ---------------- ADMIN ANALYTICS ROW (60% AreaChart / 40% Pastel KPI Cards) ---------------- */}
      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Chart (60% width = col-span-7 or 8) */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 shadow-xs border border-slate-100 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-800 flex items-center gap-2">
                  <span>Fees Collection Trend</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
                    2026 Monthly
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Monthly fee revenue collected across all active classes
                </p>
              </div>
              <div className="p-2 rounded-2xl bg-amber-50 text-amber-700">
                <Wallet className="w-5 h-5" />
              </div>
            </div>

            {/* Smooth Gold/Yellow AreaChart */}
            <div className="h-56 sm:h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={stats.monthly_trend.length > 0 ? stats.monthly_trend : []}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="feeGoldGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FACC15" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#FEF08A" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#94A3B8', fontSize: 11, fontWeight: 600 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    tickFormatter={(val) => {
                      if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`;
                      if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
                      if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
                      return `₹${val}`;
                    }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-slate-900/95 backdrop-blur-md text-white p-3 rounded-2xl shadow-xl text-xs space-y-1">
                            <p className="font-bold text-amber-300">{data.month} Collection</p>
                            <p className="text-sm font-extrabold">
                              {formatINR(data.amount)}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {data.count || 0} invoice{data.count === 1 ? '' : 's'} settled
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#EAB308"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#feeGoldGradient)"
                    dot={{ fill: '#EAB308', stroke: '#FFFFFF', strokeWidth: 2, r: 3.5 }}
                    activeDot={{ r: 6, fill: '#CA8A04', stroke: '#FEF08A', strokeWidth: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right Pastel KPI Cards (40% width = col-span-5) */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            {/* Card 1: Total Amount - Pastel Gold / Yellow */}
            <div className="bg-[#FEF9C3] rounded-3xl p-5 shadow-xs border border-amber-200/60 relative overflow-hidden transition-transform duration-150 hover:-translate-y-0.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                  Total Fees Assessed
                </span>
                <span className="p-1.5 rounded-xl bg-white/70 text-amber-800">
                  <IndianRupee className="w-4 h-4" />
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-800 tracking-tight">
                {formatINR(stats.total_amount)}
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-amber-300/40 text-[11px] font-bold text-amber-900">
                <span>Tuition: {formatINR(stats.total_tuition, { decimals: 0 })}</span>
                <span>Misc: {formatINR(stats.total_miscellaneous, { decimals: 0 })}</span>
              </div>
            </div>

            {/* Card 2: Total Tuition Fee - Pastel Purple */}
            <div className="bg-[#EDE9FE] rounded-3xl p-5 shadow-xs border border-purple-200/60 relative overflow-hidden transition-transform duration-150 hover:-translate-y-0.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-purple-900 uppercase tracking-wider">
                  Total Tuition Revenue
                </span>
                <span className="p-1.5 rounded-xl bg-white/70 text-purple-800">
                  <CreditCard className="w-4 h-4" />
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-800 tracking-tight">
                {formatINR(stats.total_tuition)}
              </div>
              <p className="text-[11px] text-purple-800/80 font-medium mt-1">
                Core academic instruction & curriculum assessment
              </p>
            </div>

            {/* Card 3: Total Miscellaneous - Pastel Sky Blue */}
            <div className="bg-[#E0F2FE] rounded-3xl p-5 shadow-xs border border-sky-200/60 relative overflow-hidden transition-transform duration-150 hover:-translate-y-0.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-sky-900 uppercase tracking-wider">
                  Total Miscellaneous
                </span>
                <span className="p-1.5 rounded-xl bg-white/70 text-sky-800">
                  <Wallet className="w-4 h-4" />
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-800 tracking-tight">
                {formatINR(stats.total_miscellaneous)}
              </div>
              <p className="text-[11px] text-sky-800/80 font-medium mt-1">
                Lab practicals, IT facilities, library & athletic access
              </p>
            </div>

            {/* Status Breakdown Bar */}
            <div className="p-3.5 rounded-2xl bg-white border border-slate-100 shadow-xs flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span className="font-semibold text-slate-600">Paid:</span>
                <strong className="text-emerald-700">{formatINR(stats.paid_amount, { decimals: 0 })}</strong>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <span className="font-semibold text-slate-600">Pending:</span>
                <strong className="text-amber-700">{formatINR(stats.pending_amount, { decimals: 0 })}</strong>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                <span className="font-semibold text-slate-600">Overdue:</span>
                <strong className="text-rose-700">{formatINR(stats.overdue_amount, { decimals: 0 })}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- STUDENT PERSONAL SUMMARY CARDS ---------------- */}
      {isStudent && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Total Fees - Pastel Sky */}
          <div className="bg-[#E0F2FE] rounded-3xl p-6 shadow-xs border border-sky-200/60 relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-sky-900 uppercase tracking-wider">
                Total Fees Assigned
              </span>
              <span className="p-1.5 rounded-xl bg-white/70 text-sky-800">
                <IndianRupee className="w-4 h-4" />
              </span>
            </div>
            <div className="text-3xl font-extrabold text-slate-800 tracking-tight">
              {formatINR(stats.total_amount)}
            </div>
            <p className="text-xs text-sky-800/80 mt-1 font-medium">
              Academic Year 2026-2027 Invoiced Total
            </p>
          </div>

          {/* Card 2: Paid Amount - Pastel Emerald */}
          <div className="bg-[#DCFCE7] rounded-3xl p-6 shadow-xs border border-emerald-200/60 relative overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
                Total Paid Amount
              </span>
              <span className="p-1.5 rounded-xl bg-white/70 text-emerald-800">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="text-3xl font-extrabold text-emerald-800 tracking-tight">
              {formatINR(stats.paid_amount)}
            </div>
            <p className="text-xs text-emerald-800/80 mt-1 font-medium">
              Cleared & settled payments
            </p>
          </div>

          {/* Card 3: Pending Balance - Pastel Amber or Rose */}
          <div
            className={`rounded-3xl p-6 shadow-xs border relative overflow-hidden ${
              stats.overdue_amount > 0
                ? 'bg-[#FFE4E6] border-rose-200/70'
                : 'bg-[#FEF9C3] border-amber-200/70'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <span
                className={`text-xs font-bold uppercase tracking-wider ${
                  stats.overdue_amount > 0 ? 'text-rose-900' : 'text-amber-900'
                }`}
              >
                Outstanding Balance
              </span>
              <span
                className={`p-1.5 rounded-xl bg-white/70 ${
                  stats.overdue_amount > 0 ? 'text-rose-800' : 'text-amber-800'
                }`}
              >
                {stats.overdue_amount > 0 ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <Clock className="w-4 h-4" />
                )}
              </span>
            </div>
            <div
              className={`text-3xl font-extrabold tracking-tight ${
                stats.overdue_amount > 0 ? 'text-rose-800' : 'text-slate-800'
              }`}
            >
              {formatINR((stats.pending_amount || 0) + (stats.overdue_amount || 0))}
            </div>
            <div className="text-xs font-bold mt-1">
              {stats.overdue_amount > 0 ? (
                <span className="text-rose-700">Payment Overdue • Please settle immediately</span>
              ) : stats.pending_amount > 0 ? (
                <span className="text-amber-800">Due on upcoming payment cycle</span>
              ) : (
                <span className="text-emerald-700">All fees fully settled</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- FEES COLLECTION LEDGER CARD ---------------- */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-xs border border-slate-100 space-y-5">
        {/* Ledger Header Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-800">
              {isStudent ? 'Payment History & Records' : 'Fee Collection Ledger'}
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
              {total} record{total === 1 ? '' : 's'}
            </span>
          </div>

          {/* Admin Filters: Search + Class Dropdown + Status Dropdown */}
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Search */}
              <div className="relative min-w-[220px] flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by student or admission ID..."
                  className="w-full pl-9 pr-3.5 py-1.5 sm:py-2 bg-slate-50 rounded-2xl text-xs sm:text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-amber-500 font-medium text-slate-800 placeholder:text-slate-400"
                />
              </div>

              {/* Class Filter */}
              <select
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 sm:py-2 bg-slate-50 rounded-2xl text-xs sm:text-sm font-semibold text-slate-700 border border-slate-200 focus:bg-white focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="">All Classes</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} - {cls.section}
                  </option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 sm:py-2 bg-slate-50 rounded-2xl text-xs sm:text-sm font-semibold text-slate-700 border border-slate-200 focus:bg-white focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="All">All Status</option>
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
          )}
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto -mx-5 sm:mx-0">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4 rounded-l-2xl">Student</th>
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3">Due Date</th>
                <th className="py-3 px-3">Tuition Fee</th>
                <th className="py-3 px-3">Miscellaneous</th>
                <th className="py-3 px-3">Total Amount</th>
                <th className="py-3 px-3">Payment Mode</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 rounded-r-2xl text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-xs sm:text-sm">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <div className="inline-block w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mb-2"></div>
                    <p className="font-semibold text-xs">Loading fee records...</p>
                  </td>
                </tr>
              ) : fees.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-bold text-slate-600 text-sm">No fee records found</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {isStudent
                        ? 'No fee invoices currently assigned to your student account.'
                        : 'No records matching the selected search and filter criteria.'}
                    </p>
                  </td>
                </tr>
              ) : (
                fees.map((fee) => {
                  const student = fee.student;
                  const fullName = student?.user?.full_name || 'Student';
                  const admNo = student?.admission_number || 'N/A';
                  const rollNo = student?.roll_number || '—';
                  const className = student?.class_ ? `${student.class_.name} - ${student.class_.section}` : '—';
                  const isPaid = String(fee.status).toLowerCase() === 'paid';

                  return (
                    <tr key={fee.id} className="hover:bg-slate-50/60 transition-colors group">
                      {/* Student info */}
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 font-extrabold text-xs flex items-center justify-center shrink-0">
                            {fullName.charAt(0)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-800">{fullName}</div>
                            <div className="text-[11px] text-slate-400 font-medium">
                              {admNo} {rollNo !== '—' && `• Roll ${rollNo}`}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Class */}
                      <td className="py-3.5 px-3 text-slate-600 font-medium">{className}</td>

                      {/* Due Date */}
                      <td className="py-3.5 px-3 text-slate-600 font-medium">
                        {formatDateDisplay(fee.due_date)}
                      </td>

                      {/* Tuition Fee */}
                      <td className="py-3.5 px-3 text-slate-600 font-semibold">
                        {formatINR(fee.tuition_fee)}
                      </td>

                      {/* Miscellaneous Fee */}
                      <td className="py-3.5 px-3 text-slate-600 font-semibold">
                        {formatINR(fee.miscellaneous_fee)}
                      </td>

                      {/* Total Amount */}
                      <td className="py-3.5 px-3 font-extrabold text-slate-800">
                        {formatINR(fee.total_amount)}
                      </td>

                      {/* Payment Mode */}
                      <td className="py-3.5 px-3 text-slate-500 font-medium">
                        {isPaid && fee.payment_mode ? (
                          <span className="inline-flex items-center gap-1">
                            <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                            <span>{fee.payment_mode}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-3">{renderStatusBadge(fee.status)}</td>

                      {/* Actions: Admin (Receipt for Paid + Edit + Delete) */}
                      {isAdmin && (
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {isPaid && (
                              <button
                                onClick={() => handleOpenReceiptModal(fee)}
                                title="Download Official Fee Receipt (PDF)"
                                className="p-1.5 rounded-xl text-amber-600 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenEditModal(fee)}
                              title="Edit Fee Record"
                              className="p-1.5 rounded-xl text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleOpenDeleteModal(fee)}
                              title="Delete Fee Record"
                              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}

                      {/* Actions: Student (Receipt for Paid) */}
                      {isStudent && (
                        <td className="py-3.5 px-4 text-right">
                          {isPaid ? (
                            <button
                              onClick={() => handleOpenReceiptModal(fee)}
                              title="Download Official Fee Receipt (PDF)"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs shadow-xs shadow-amber-500/20 transition-all cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Receipt</span>
                            </button>
                          ) : (
                            <span className="text-slate-300 font-bold text-sm select-none">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {pages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
            <span className="text-slate-400">
              Showing page <strong className="text-slate-700">{page}</strong> of{' '}
              <strong className="text-slate-700">{pages}</strong> ({total} total records)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
              <button
                disabled={page >= pages}
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ---------------- ADD / EDIT FEE MODAL (ADMIN ONLY) ---------------- */}
      {isAdmin && (
        <Modal
          isOpen={isAddEditModalOpen}
          onClose={() => setIsAddEditModalOpen(false)}
          title={editingFee ? 'Edit Fee Record' : 'Assign New Student Fee'}
          maxWidth="max-w-lg"
        >
          {modalError && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{modalError}</span>
            </div>
          )}

          <form onSubmit={handleSubmitFee} className="space-y-4">
            {/* Student Picker (Disabled if editing) */}
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Student
              </label>
              {editingFee ? (
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
                  {editingFee.student?.user?.full_name} ({editingFee.student?.admission_number})
                </div>
              ) : (
                <select
                  required
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-amber-500 font-semibold text-slate-700"
                >
                  <option value="" disabled>Select Student...</option>
                  {studentsList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.user?.full_name} ({s.admission_number} • {s.class_ ? `${s.class_.name}-${s.class_.section}` : 'No class'})
                    </option>
                  ))}
                </select>
              )}

              {/* Class indicator badge */}
              {selectedStudentObj?.class_ && (
                <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold">Assigned Class:</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200/80 text-[11px]">
                    {selectedStudentObj.class_.name} - Section {selectedStudentObj.class_.section}
                  </span>
                </div>
              )}
            </div>

            {/* Session & Due Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Academic Session
                </label>
                <select
                  value={formSession}
                  onChange={(e) => setFormSession(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-amber-500 font-semibold text-slate-700"
                >
                  <option value="2026-2027">2026-2027</option>
                  <option value="2027-2028">2027-2028</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  required
                  value={formDueDate}
                  onChange={(e) => setFormDueDate(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-amber-500 font-semibold text-slate-700"
                />
              </div>
            </div>

            {/* Tuition Fee & Miscellaneous Fee */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Tuition Fee (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={formTuitionFee}
                  onChange={(e) => setFormTuitionFee(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-amber-500 font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                  Miscellaneous Fee (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={formMiscFee}
                  onChange={(e) => setFormMiscFee(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-amber-500 font-semibold text-slate-800"
                />
              </div>
            </div>

            {/* Total Amount Readout */}
            <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-2xl flex items-center justify-between">
              <span className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                Total Amount (Auto-Calculated)
              </span>
              <span className="text-lg font-extrabold text-amber-950">
                {formatINR(calculatedTotal)}
              </span>
            </div>

            {/* Fee Status */}
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Fee Status
              </label>
              <select
                value={formStatus}
                onChange={(e) => {
                  const nextStatus = e.target.value;
                  setFormStatus(nextStatus);
                  if (nextStatus === 'Paid') {
                    if (!formPaidDate) setFormPaidDate(new Date().toISOString().split('T')[0]);
                    if (!formReferenceDate) setFormReferenceDate(new Date().toISOString().split('T')[0]);
                    if (!formPaymentMode) setFormPaymentMode('Online Payment');
                  } else {
                    setFormPaymentMode('');
                    setFormPaidDate('');
                    setFormReferenceNo('');
                    setFormReferenceDate('');
                  }
                }}
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-amber-500 font-semibold text-slate-700 cursor-pointer"
              >
                <option value="Pending">Pending (Invoice Dispatched / Awaiting Payment)</option>
                <option value="Paid">Paid (Settled & Auto-Generate Official Receipt)</option>
                <option value="Overdue">Overdue (Payment Due Passed)</option>
              </select>
            </div>

            {/* Paid Settlement Fields: Mode, Reference No, Paid Date, Reference Date */}
            {formStatus === 'Paid' && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-200/90 rounded-2xl space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-900 uppercase tracking-wide">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Payment Receipt & Settlement Details</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300">
                    Auto-Receipt Active
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-950 uppercase mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={formPaymentMode}
                      onChange={(e) => setFormPaymentMode(e.target.value)}
                      className="w-full px-3.5 py-2 bg-white rounded-xl text-xs sm:text-sm border border-emerald-200 focus:outline-none focus:border-emerald-500 font-semibold text-slate-800"
                    >
                      <option value="Online Payment">Online Payment</option>
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Cheque/DD">Cheque/DD</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-emerald-950 uppercase mb-1">
                      Reference / UTR / Cheque No.
                    </label>
                    <input
                      type="text"
                      value={formReferenceNo}
                      onChange={(e) => setFormReferenceNo(e.target.value)}
                      placeholder="e.g. TXN-98214490, UTR-HDFC-88219"
                      className="w-full px-3.5 py-2 bg-white rounded-xl text-xs sm:text-sm border border-emerald-200 focus:outline-none focus:border-emerald-500 font-semibold text-slate-800 placeholder:text-slate-400"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-emerald-950 uppercase mb-1">
                      Paid Date
                    </label>
                    <input
                      type="date"
                      value={formPaidDate}
                      onChange={(e) => {
                        setFormPaidDate(e.target.value);
                        if (!formReferenceDate) setFormReferenceDate(e.target.value);
                      }}
                      className="w-full px-3.5 py-2 bg-white rounded-xl text-xs sm:text-sm border border-emerald-200 focus:outline-none focus:border-emerald-500 font-semibold text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-emerald-950 uppercase mb-1">
                      Reference Date
                    </label>
                    <input
                      type="date"
                      value={formReferenceDate}
                      onChange={(e) => setFormReferenceDate(e.target.value)}
                      className="w-full px-3.5 py-2 bg-white rounded-xl text-xs sm:text-sm border border-emerald-200 focus:outline-none focus:border-emerald-500 font-semibold text-slate-800"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Remarks */}
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                Remarks / Payment Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={formRemarks}
                onChange={(e) => setFormRemarks(e.target.value)}
                placeholder="e.g. Receipt #APX-4919, semester installment"
                className="w-full px-4 py-2 bg-slate-50 rounded-2xl text-xs sm:text-sm border border-slate-200 focus:bg-white focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Modal Actions */}
            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsAddEditModalOpen(false)}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={modalLoading}
                className="px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                {modalLoading ? 'Saving...' : editingFee ? 'Update Fee Record' : 'Create Fee Record'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ---------------- DELETE CONFIRMATION MODAL (ADMIN ONLY) ---------------- */}
      {isAdmin && (
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          title="Delete Fee Record"
          maxWidth="max-w-sm"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Are you sure you want to delete this fee record for{' '}
              <strong className="text-slate-800">
                {feeToDelete?.student?.user?.full_name}
              </strong>{' '}
              amounting to{' '}
              <strong className="text-slate-800">
                {formatINR(feeToDelete?.total_amount)}
              </strong>
              ? This action cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 rounded-2xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={modalLoading}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold shadow-md shadow-rose-500/20 transition-all disabled:opacity-50"
              >
                {modalLoading ? 'Deleting...' : 'Delete Record'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ---------------- OFFICIAL FEE RECEIPT MODAL ---------------- */}
      <FeeReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        fee={feeForReceipt}
        instituteName={user?.institute_name}
        logoUrl={user?.logo_url}
        address={user?.address}
        userRole={user?.role}
      />
    </div>
  );
};

export default FeesPage;
