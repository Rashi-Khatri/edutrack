import React, { useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Download,
  X,
  CheckCircle2,
  Building2,
  Receipt,
  Printer,
  CreditCard,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * Convert numeric Indian Rupee amount into formal words.
 * e.g., 5000 -> "Rupees Five Thousand Only"
 */
export function amountToWordsINR(amount) {
  const num = parseFloat(amount) || 0;
  if (num <= 0) return 'Rupees Zero Only';

  const singleDigits = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const convertTwoDigits = (n) => {
    if (n < 20) return singleDigits[n];
    const t = tens[Math.floor(n / 10)];
    const u = singleDigits[n % 10];
    return t + (u ? ' ' + u : '');
  };

  const convertThreeDigits = (n) => {
    let s = '';
    const h = Math.floor(n / 100);
    const r = n % 100;
    if (h > 0) {
      s += singleDigits[h] + ' Hundred';
      if (r > 0) s += ' ';
    }
    if (r > 0) {
      s += convertTwoDigits(r);
    }
    return s;
  };

  const intPart = Math.floor(num);
  const paise = Math.round((num - intPart) * 100);

  const crore = Math.floor(intPart / 10000000);
  let rem = intPart % 10000000;
  const lakh = Math.floor(rem / 100000);
  rem = rem % 100000;
  const thousand = Math.floor(rem / 1000);
  rem = rem % 1000;
  const hundred = rem;

  const parts = [];
  if (crore > 0) parts.push(convertThreeDigits(crore) + ' Crore');
  if (lakh > 0) parts.push(convertThreeDigits(lakh) + ' Lakh');
  if (thousand > 0) parts.push(convertThreeDigits(thousand) + ' Thousand');
  if (hundred > 0) parts.push(convertThreeDigits(hundred));

  const words = parts.join(' ').trim();
  let result = 'Rupees ' + (words || 'Zero');

  if (paise > 0) {
    result += ' and ' + convertTwoDigits(paise).trim() + ' Paise';
  }

  return result + ' Only';
}

/**
 * Format currency with en-IN numbering locale
 */
export const formatINR = (val, { decimals = 2 } = {}) => {
  const num = Number(val || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
};

/**
 * Format ISO date string into DD-MM-YYYY
 */
export const formatDateDisplay = (dateStr) => {
  if (!dateStr) return '—';
  const clean = String(dateStr).split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${d.padStart(2, '0')}-${m.padStart(2, '0')}-${y}`;
  }
  return dateStr;
};

/**
 * Loads an image from a URL, renders it onto an off-screen HTML canvas,
 * and converts it into a PNG data URL.
 * Sets img.crossOrigin = 'anonymous' and resolves null gracefully on errors.
 */
export const loadImageAsDataURL = (url) => {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    if (url.startsWith('data:image/')) return resolve(url);

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width || 200;
        canvas.height = img.naturalHeight || img.height || 200;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL('image/png');
        resolve(dataUrl);
      } catch (err) {
        console.warn('Canvas export to data URL failed:', err);
        resolve(null);
      }
    };

    img.onerror = () => {
      console.warn('Failed to load institute logo image from:', url);
      resolve(null);
    };

    img.src = url;
  });
};

/**
 * Direct Client-Side PDF Generation using jsPDF and autoTable
 * Generates an official, 1-page A4 college fee receipt and triggers immediate download.
 */
export async function generateFeeReceiptPDF(fee, options = {}, copyType = 'STUDENT COPY') {
  if (!fee) return;

  const student = fee.student || {};
  const studentName = student.user?.full_name || 'Student';
  const admissionNo = student.admission_number || '—';
  const rollNo = student.roll_number || '—';
  const className = student.class_ ? `${student.class_.name} - ${student.class_.section}` : '—';
  const session = fee.session || '2026-2027';
  const receiptNo = fee.receipt_no || `APX/${session.slice(-5)}/0001`;
  const receiptDate = formatDateDisplay(fee.reference_date || fee.paid_date || fee.due_date);
  const paymentMode = fee.payment_mode || 'Online Payment';
  const referenceNo = fee.reference_no || 'TXN-' + (fee.id ? String(fee.id).slice(0, 8).toUpperCase() : 'N/A');

  const tuitionFee = parseFloat(fee.tuition_fee) || 0;
  const miscFee = parseFloat(fee.miscellaneous_fee) || 0;
  const totalAmount = parseFloat(fee.total_amount) || tuitionFee + miscFee;

  const instituteName = options.instituteName || 'Apex Institute of Science & Technology';
  const instituteAddress = options.address || '102 Knowledge Park, Ring Road, Surat, Gujarat - 395007';

  // Load logo as PNG data URL if provided
  let logoDataUrl = options.logoDataUrl || null;
  if (!logoDataUrl && options.logoUrl) {
    logoDataUrl = await loadImageAsDataURL(options.logoUrl);
  }

  // Format with "Rs." for clean standard Helvetica rendering without Unicode replacement glyphs
  const formatRs = (val) => {
    const num = Number(val || 0);
    return `Rs. ${num.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  // Initialize jsPDF A4 portrait
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // 1. Outer & Inner Border Frames (A4 = 210 x 297mm; Margins = 12mm)
  doc.setDrawColor(51, 65, 85); // slate-700
  doc.setLineWidth(0.5);
  doc.rect(12, 12, 186, 273);

  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.15);
  doc.rect(13.5, 13.5, 183, 270);

  // Logo on Left Header (doc.addImage(logoDataUrl, 'PNG', 18, 16, 18, 18))
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', 18, 16, 18, 18);
    } catch (e) {
      console.warn('Could not add logo to PDF:', e);
    }
  }

  // 2. Centered Institute Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(instituteName.toUpperCase(), 105, 23, { align: 'center' });

  // Clean Address Subheader ONLY
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105); // slate-600
  doc.text(instituteAddress, 105, 29, { align: 'center', maxWidth: 130 });

  // Divider line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(16, 35.5, 194, 35.5);

  // Rounded Pill Box "FEE RECEIPT"
  doc.setFillColor(254, 243, 199); // amber-100
  doc.setDrawColor(217, 119, 6); // amber-600
  doc.setLineWidth(0.35);
  doc.roundedRect(80, 38.5, 50, 7.5, 3.75, 3.75, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(120, 53, 15); // amber-900
  doc.text('FEE RECEIPT', 105, 43.8, { align: 'center' });

  // 3. 2-Column Student & Receipt Metadata Grid
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setFillColor(248, 250, 252); // slate-50
  doc.setLineWidth(0.3);
  doc.roundedRect(16, 49, 178, 36, 2, 2, 'FD');

  // Vertical separator between left & right columns
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.15);
  doc.line(105, 51, 105, 83);

  // Left Column
  const drawMetaRow = (label, value, y, isRight = false) => {
    const labelX = isRight ? 110 : 20;
    const valueX = isRight ? 142 : 52;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(label, labelX, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42); // slate-900
    doc.text(value, valueX, y);
  };

  drawMetaRow('Receipt No.:', receiptNo, 55, false);
  drawMetaRow('Received From:', studentName, 61.5, false);
  drawMetaRow('Class & Section:', className, 68, false);
  drawMetaRow('Academic Session:', session, 74.5, false);
  drawMetaRow('Admission No.:', admissionNo, 81, false);

  // Right Column
  drawMetaRow('Receipt Date:', receiptDate, 55, true);
  drawMetaRow('Roll Number:', rollNo, 61.5, true);
  drawMetaRow('Payment Mode:', paymentMode, 68, true);
  drawMetaRow('Transaction / Ref:', referenceNo, 74.5, true);

  // Payment Status badge on row 5
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('Payment Status:', 110, 81);

  doc.setFillColor(220, 252, 231); // emerald-100
  doc.setDrawColor(134, 239, 172); // emerald-300
  doc.setLineWidth(0.25);
  doc.roundedRect(142, 77.8, 16, 4.5, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(22, 101, 52); // emerald-800
  doc.text('PAID', 150, 81.2, { align: 'center' });

  // 4. Particulars Table (autoTable)
  const tableRows = [
    [
      '1',
      'Tuition Fees (Instruction, Curriculum & Lab Practical Enrollment)',
      formatRs(tuitionFee),
      formatRs(tuitionFee),
      'Rs. 0.00',
    ],
  ];

  if (miscFee > 0) {
    tableRows.push([
      '2',
      'Miscellaneous Fees (IT, Library, Sports & Student Amenities)',
      formatRs(miscFee),
      formatRs(miscFee),
      'Rs. 0.00',
    ]);
  }

  autoTable(doc, {
    startY: 89,
    margin: { left: 16, right: 16 },
    theme: 'grid',
    head: [['Sr.', 'Particulars / Fee Breakdown', 'Total Amount', 'Received Amount', 'Balance']],
    body: tableRows,
    foot: [
      [
        { content: 'Grand Total (Settled in Full)', colSpan: 2, styles: { halign: 'right', fontStyle: 'bold' } },
        formatRs(totalAmount),
        formatRs(totalAmount),
        'Rs. 0.00',
      ],
    ],
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8,
      cellPadding: 2.2,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    bodyStyles: {
      textColor: [30, 41, 59],
      fontSize: 7.8,
      cellPadding: 2.5,
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
    },
    footStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: 2.6,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      1: { cellWidth: 86, halign: 'left' },
      2: { cellWidth: 26, halign: 'right' },
      3: { cellWidth: 26, halign: 'right', textColor: [22, 101, 52] },
      4: { cellWidth: 26, halign: 'right', textColor: [100, 116, 139] },
    },
  });

  // 5. Footer Details Below Table
  let currentY = (doc.lastAutoTable?.finalY || 135) + 4;

  // Amount in Words Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(16, currentY, 178, 9.5, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Received Amount in Words:', 20, currentY + 6);

  doc.setFont('helvetica', 'bolditalic');
  doc.setTextColor(15, 23, 42);
  const wordsText = amountToWordsINR(totalAmount);
  doc.text(wordsText, 62, currentY + 6);

  currentY += 13;

  // Payment Transaction Summary Row
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(16, currentY, 178, 8, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Payment Mode: ${paymentMode}     |     Reference / UTR: ${referenceNo}     |     Settled Date: ${receiptDate}`,
    20,
    currentY + 5.2
  );

  currentY += 12;

  // Terms & Conditions (Left) and Signatory Box (Right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Important Terms & Conditions:', 16, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text('1. Online / computer generated fee receipt does not require physical stamp and signature.', 16, currentY + 4.5);
  doc.text('2. Fees once paid are non-refundable and non-transferable under normal institutional rules.', 16, currentY + 8.5);

  // Digital Signatory Box on Right
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.2);
  doc.line(135, currentY + 12, 185, currentY + 12);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(148, 163, 184);
  doc.text('[E-VERIFIED & DIGITALLY SIGNED]', 160, currentY + 9.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text(instituteName, 160, currentY + 16.5, { align: 'center' });

  // Bottom Copy Tag
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(150, 267, 36, 5.5, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(51, 65, 85);
  doc.text(copyType, 168, 270.8, { align: 'center' });

  // Verification Seal & Timestamp
  doc.setDrawColor(226, 232, 240);
  doc.line(16, 275, 194, 275);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Receipt Issued: ${new Date().toLocaleDateString('en-GB')} ${new Date().toLocaleTimeString()} • Verified by EduTrack System`,
    16,
    278.5
  );

  // 6. Direct Clean Download
  const safeReceiptNo = receiptNo.replace(/[/\\?%*:|"<>]/g, '_');
  doc.save(`Fee_Receipt_${safeReceiptNo}.pdf`);
}

/**
 * FeeReceiptModal Component
 */
export const FeeReceiptModal = ({
  isOpen,
  onClose,
  fee,
  instituteName = 'Apex Institute of Science & Technology',
  logoUrl = '',
  address = '102 Knowledge Park, Ring Road, Surat, Gujarat - 395007',
  userRole,
}) => {
  const { user } = useAuth() || {};
  const currentRole = String(userRole || user?.role || '').toUpperCase();
  const isAdmin = currentRole === 'ADMIN';

  // For students, copyType is strictly 'STUDENT COPY'. Only admins can toggle between Student and Institute copy.
  const [copyType, setCopyType] = useState('STUDENT COPY');
  const effectiveCopyType = isAdmin ? copyType : 'STUDENT COPY';
  const [downloading, setDownloading] = useState(false);

  if (!isOpen || !fee) return null;

  const displayAddress = address || '102 Knowledge Park, Ring Road, Surat, Gujarat - 395007';

  const student = fee.student || {};
  const studentName = student.user?.full_name || 'Student';
  const admissionNo = student.admission_number || '—';
  const rollNo = student.roll_number || '—';
  const className = student.class_ ? `${student.class_.name} - ${student.class_.section}` : '—';
  const session = fee.session || '2026-2027';
  const receiptNo = fee.receipt_no || `APX/${session.slice(-5)}/0001`;
  const receiptDate = formatDateDisplay(fee.reference_date || fee.paid_date || fee.due_date);
  const paymentMode = fee.payment_mode || 'Online Payment';
  const referenceNo = fee.reference_no || 'TXN-' + (fee.id ? String(fee.id).slice(0, 8).toUpperCase() : 'N/A');

  const tuitionFee = parseFloat(fee.tuition_fee) || 0;
  const miscFee = parseFloat(fee.miscellaneous_fee) || 0;
  const totalAmount = parseFloat(fee.total_amount) || tuitionFee + miscFee;

  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      const logoDataUrl = await loadImageAsDataURL(logoUrl);
      await generateFeeReceiptPDF(
        fee,
        { instituteName, logoUrl, logoDataUrl, address: displayAddress },
        effectiveCopyType
      );
    } catch (err) {
      console.error('Failed to generate PDF receipt:', err);
    } finally {
      setTimeout(() => setDownloading(false), 500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6">
      {/* Modal Dialog Card */}
      <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto">
        {/* Top Control Bar */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold tracking-tight">Official Fee Receipt</h4>
              <p className="text-[11px] text-slate-400">Formal A4 College Invoice & Receipt</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Copy switcher - Admin Only */}
            {isAdmin && (
              <div className="hidden sm:flex bg-slate-800 rounded-xl p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCopyType('STUDENT COPY')}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                    effectiveCopyType === 'STUDENT COPY'
                      ? 'bg-amber-500 text-slate-900 font-extrabold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Student Copy
                </button>
                <button
                  type="button"
                  onClick={() => setCopyType('INSTITUTE COPY')}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                    effectiveCopyType === 'INSTITUTE COPY'
                      ? 'bg-amber-500 text-slate-900 font-extrabold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Institute Copy
                </button>
              </div>
            )}

            {/* Direct Client-Side PDF Download */}
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPDF}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloading ? 'Generating PDF...' : 'Download Receipt (PDF)'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal On-Screen Receipt Preview */}
        <div className="p-6 sm:p-7 bg-white text-slate-900 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Header Banner */}
          <div className="border-b-2 border-slate-800 pb-3.5">
            <div className="flex items-center justify-between gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 flex items-center justify-center rounded-2xl bg-slate-50 border border-slate-200 p-2">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={instituteName}
                    className="max-h-full max-w-full object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <Building2 className="w-10 h-10 text-slate-700" />
                )}
              </div>

              <div className="flex-1 text-center space-y-1">
                <h1 className="text-lg sm:text-2xl font-black uppercase tracking-tight text-slate-900 leading-tight">
                  {instituteName}
                </h1>
                <p className="text-xs sm:text-sm font-medium text-slate-600">
                  {displayAddress}
                </p>
              </div>

              <div className="shrink-0 text-right space-y-1">
                <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-black tracking-widest uppercase bg-slate-100 text-slate-800 border border-slate-300">
                  {effectiveCopyType}
                </span>
                <div className="text-[10px] font-mono text-slate-400">
                  REF: {fee.id ? String(fee.id).slice(0, 8).toUpperCase() : 'FEES'}
                </div>
              </div>
            </div>

            <div className="mt-2.5 text-center">
              <span className="inline-block px-6 py-0.5 rounded-full border-2 border-slate-800 bg-amber-50 text-slate-900 font-black text-xs sm:text-sm tracking-widest uppercase shadow-xs">
                FEE COLLECTION RECEIPT
              </span>
            </div>
          </div>

          {/* 2-Column Student & Metadata Grid */}
          <div className="border border-slate-300 rounded-xl p-3 sm:p-3.5 bg-slate-50/60 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
            {/* Left Column */}
            <div className="space-y-1">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-0.5">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Receipt No.:</span>
                <span className="font-mono font-black text-slate-900 text-sm tracking-wide">
                  {receiptNo}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-0.5">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Received From:</span>
                <span className="font-extrabold text-slate-900 text-xs sm:text-sm">
                  {studentName}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-0.5">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Class & Section:</span>
                <span className="font-bold text-slate-800">{className}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-0.5">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Admission No.:</span>
                <span className="font-bold text-slate-800 font-mono">{admissionNo}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Academic Session:</span>
                <span className="font-bold text-slate-800">{session}</span>
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-1">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-0.5">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Receipt Date:</span>
                <span className="font-bold text-slate-900">{receiptDate}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-0.5">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Roll Number:</span>
                <span className="font-bold text-slate-800 font-mono">{rollNo}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-0.5">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Payment Mode:</span>
                <span className="font-bold text-slate-800">{paymentMode}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-0.5">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Transaction / Ref:</span>
                <span className="font-mono font-bold text-slate-800 text-[11px]">{referenceNo}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-bold uppercase text-[10px]">Payment Status:</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>PAID</span>
                </span>
              </div>
            </div>
          </div>

          {/* Particulars Table with Watermark */}
          <div className="relative border border-slate-300 rounded-xl overflow-hidden bg-white">
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.06] select-none">
              {logoUrl ? (
                <img src={logoUrl} alt="" className="w-44 h-44 object-contain filter grayscale" />
              ) : (
                <Building2 className="w-44 h-44 text-slate-900" />
              )}
            </div>

            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-black uppercase text-[11px] tracking-wider">
                  <th className="py-2 px-3 w-14 text-center border-r border-slate-300">Sr.</th>
                  <th className="py-2 px-3.5 border-r border-slate-300">Particulars / Fee Breakdown</th>
                  <th className="py-2 px-3 text-right border-r border-slate-300">Total Amount (₹)</th>
                  <th className="py-2 px-3 text-right border-r border-slate-300 text-emerald-800">Received (₹)</th>
                  <th className="py-2 px-3 text-right text-slate-500">Outstanding (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tuitionFee > 0 && (
                  <tr>
                    <td className="py-2 px-3 text-center font-bold text-slate-600 border-r border-slate-200">1</td>
                    <td className="py-2 px-3.5 font-semibold text-slate-800 border-r border-slate-200">
                      <div>Tuition Fees (Instruction, Curriculum & Lab Practical)</div>
                      <div className="text-[10px] text-slate-400 font-normal">Academic term enrollment charge</div>
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-800 border-r border-slate-200">
                      {formatINR(tuitionFee)}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-emerald-700 border-r border-slate-200">
                      {formatINR(tuitionFee)}
                    </td>
                    <td className="py-2 px-3 text-right font-medium text-slate-400">
                      ₹0.00
                    </td>
                  </tr>
                )}

                {miscFee > 0 && (
                  <tr>
                    <td className="py-2 px-3 text-center font-bold text-slate-600 border-r border-slate-200">2</td>
                    <td className="py-2 px-3.5 font-semibold text-slate-800 border-r border-slate-200">
                      <div>Miscellaneous Fees (IT, Library, Sports & Activity Facilities)</div>
                      <div className="text-[10px] text-slate-400 font-normal">Campus amenities & student development</div>
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-800 border-r border-slate-200">
                      {formatINR(miscFee)}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-emerald-700 border-r border-slate-200">
                      {formatINR(miscFee)}
                    </td>
                    <td className="py-2 px-3 text-right font-medium text-slate-400">
                      ₹0.00
                    </td>
                  </tr>
                )}

                {/* Total Summary Row */}
                <tr className="bg-slate-100/90 font-black border-t-2 border-slate-300 text-xs sm:text-sm">
                  <td colSpan={2} className="py-2.5 px-3.5 text-slate-900 uppercase tracking-wide border-r border-slate-300">
                    Grand Total
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-900 border-r border-slate-300 font-mono">
                    {formatINR(totalAmount)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-800 border-r border-slate-300 font-mono">
                    {formatINR(totalAmount)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-500 font-mono">
                    ₹0.00
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Amount in Words */}
          <div className="border border-slate-300 rounded-xl p-3 bg-slate-50/70 space-y-1 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-baseline gap-1">
              <span className="font-bold text-slate-600 uppercase text-[10px] tracking-wider shrink-0">
                Amount in Words:
              </span>
              <span className="font-extrabold text-slate-900 italic tracking-wide">
                {amountToWordsINR(totalAmount)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 pt-1 border-t border-slate-200 text-[11px] text-slate-600">
              <div>
                <strong>Payment Mode:</strong> {paymentMode}
              </div>
              <div>
                <strong>Ref / UTR No.:</strong> <span className="font-mono">{referenceNo}</span>
              </div>
              <div>
                <strong>Dated:</strong> {receiptDate}
              </div>
              {fee?.remarks && (
                <div>
                  <strong>Notes:</strong> {fee.remarks}
                </div>
              )}
            </div>
          </div>

          {/* Footer Terms & Signatures */}
          <div className="pt-1.5 border-t border-slate-200 text-xs text-slate-500 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div className="text-[10px] text-slate-500 space-y-0.5">
                <p className="font-bold text-slate-700 uppercase">Important Terms & Conditions:</p>
                <p>1. Online / computer generated fee receipt does not require physical stamp and signature.</p>
                <p>2. Fees once paid are non-refundable and non-transferable under normal circumstances.</p>
              </div>

              <div className="flex flex-col items-end text-right">
                <div className="w-44 pt-7 border-b border-slate-400 text-center">
                  <span className="font-mono text-[9px] text-slate-400 block pb-0.5">
                    [E-VERIFIED & DIGITALLY SIGNED]
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-semibold mt-1">
                  {instituteName}
                </div>
              </div>
            </div>

            <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-mono">
              <span>Receipt Issued: {new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString()}</span>
              <span>{effectiveCopyType} • Official EduTrack Verification Seal</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeeReceiptModal;
