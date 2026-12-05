'use client';

import React from 'react';
import { CheckCircle2, Download, X, FileCheck2 } from 'lucide-react';

export interface PdfDownloadSuccessProps {
  isOpen: boolean;
  downloadUrl: string;
  originalFileName: string;
  editedCount: number;
  lang?: 'id' | 'en';
  onClose: () => void;
}

const MODAL_TEXT = {
  id: {
    title: 'PDF Berhasil Disimpan',
    subtitle: 'Dokumen Anda telah selesai diproses dan siap diunduh.',
    changesSummary: (count: number) =>
      count > 0
        ? `${count} perubahan diterapkan langsung ke dokumen.`
        : 'Dokumen diekspor tanpa perubahan isi.',
    downloadBtn: 'Unduh Hasil PDF',
    backToEditor: 'Kembali ke Editor',
  },
  en: {
    title: 'PDF Saved Successfully',
    subtitle: 'Your document has been processed and is ready to download.',
    changesSummary: (count: number) =>
      count > 0
        ? `${count} change${count > 1 ? 's' : ''} applied directly to the document.`
        : 'Document exported with no content changes.',
    downloadBtn: 'Download PDF',
    backToEditor: 'Back to Editor',
  },
} as const;

export default function PdfDownloadSuccess({
  isOpen,
  downloadUrl,
  originalFileName,
  editedCount,
  lang = 'id',
  onClose,
}: PdfDownloadSuccessProps) {
  if (!isOpen) return null;

  const t = MODAL_TEXT[lang];
  const baseName = originalFileName.replace(/\.pdf$/i, '');
  const outputFileName = `${baseName}_edited.pdf`;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {t.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{t.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-center gap-3">
          <FileCheck2 className="h-5 w-5 text-red-700 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-800 truncate">
              {outputFileName}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t.changesSummary(editedCount)}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row-reverse gap-2">
          <a
            href={downloadUrl}
            download={outputFileName}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 hover:bg-red-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition"
          >
            <Download className="h-4 w-4" />
            <span>{t.downloadBtn}</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 transition cursor-pointer"
          >
            {t.backToEditor}
          </button>
        </div>
      </div>
    </div>
  );
}