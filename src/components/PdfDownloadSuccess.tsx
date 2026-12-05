'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ArrowLeft,
  FilePlus2,
  Share2,
  Copy,
  Check,
  Sparkles,
  FileCheck2,
  X,
} from 'lucide-react';

interface PdfDownloadSuccessProps {
  isOpen: boolean;
  downloadUrl: string;
  originalFileName: string;
  editedCount: number;
  onClose: () => void;
  onResetFile?: () => void;
}

export default function PdfDownloadSuccess({
  isOpen,
  downloadUrl,
  originalFileName,
  editedCount,
  onClose,
  onResetFile,
}: PdfDownloadSuccessProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const resolvedName = (originalFileName || 'dokumen.pdf').trim();
  const outputFileName = resolvedName.toLowerCase().endsWith('.pdf')
    ? `edited-${resolvedName}`
    : `edited-${resolvedName}.pdf`;

  const shareText =
    'Edit PDF sekarang praktis banget tanpa ribet instal aplikasi dan gratis! Bisa edit teks, tanda tangan, stempel, sampai coret revisi langsung dari browser pakai editinPDF. Cobain deh:';

  const handleCopyShare = async () => {
    const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const fullMessage = `${shareText} ${appUrl}`.trim();

    try {
      await navigator.clipboard.writeText(fullMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = fullMessage;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'editinPDF — Edit PDF Praktis Langsung di Browser',
          text: shareText,
          url: appUrl,
        });
      } catch {
        // User membatalkan dialog share
      }
    } else {
      handleCopyShare();
    }
  };

  const handleResetAction = () => {
    if (onResetFile) {
      onResetFile();
    } else {
      window.location.reload();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Banner Sukses Atas */}
        <div className="bg-gradient-to-br from-emerald-500 to-teal-600 px-6 pt-7 pb-6 text-center text-white relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-15 h-15 mx-auto mb-3 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shadow-inner ring-4 ring-white/15">
            <CheckCircle2 className="w-8 h-8 text-white stroke-[2.3]" />
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            PDF Berhasil Disimpan!
          </h2>
          <p className="text-emerald-50 text-xs sm:text-sm mt-1">
            Dokumen Anda telah selesai diproses dan siap diunduh.
          </p>
        </div>

        {/* Body Kartu */}
        <div className="p-5 sm:p-6 flex flex-col gap-4">
          {/* Ringkasan File */}
          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200/90 rounded-2xl px-4 py-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5 text-red-700" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                {outputFileName}
              </p>
              <p className="text-[11px] text-slate-500">
                {editedCount > 0
                  ? `${editedCount} perubahan berhasil diterapkan`
                  : 'Dokumen siap diunduh'}
              </p>
            </div>
          </div>

          {/* Area Tombol Aksi */}
          <div className="flex flex-col gap-2.5">
            {/* 1. Button Utama Panjang: Unduh Hasil PDF */}
            <a
              href={downloadUrl}
              download={outputFileName}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 bg-red-700 hover:bg-red-800 active:scale-[0.99] text-white font-bold text-sm rounded-xl shadow-md shadow-red-700/20 transition cursor-pointer"
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
              <span>Unduh Hasil PDF</span>
            </a>

            {/* 2. Dua Button Sejajar di Bawahnya: Kembali ke Editor & Ganti File */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-300 font-semibold text-xs sm:text-sm rounded-xl transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Kembali ke Editor</span>
              </button>

              <button
                type="button"
                onClick={handleResetAction}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 border border-transparent hover:border-red-200 font-semibold text-xs sm:text-sm rounded-xl transition cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4 shrink-0" />
                <span>Ganti File</span>
              </button>
            </div>
          </div>

          {/* Kartu Promosi & Rekomendasi ke Teman */}
          <div className="rounded-2xl bg-gradient-to-br from-amber-50/90 via-red-50/60 to-rose-50/80 border border-red-100 p-4">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-red-700/10 text-red-700 flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-800">
                  Bantu Temanmu Edit PDF Lebih Cepat!
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed mt-1">
                  Merasa terbantu dengan{' '}
                  <span className="font-bold text-slate-800">editinPDF</span>?
                  Bagikan dan rekomendasikan aplikasi gratis ini ke teman
                  kuliah, rekan kerja, atau keluarga agar urusan dokumen mereka
                  ikut beres dalam hitungan detik.
                </p>

                <div className="flex items-center gap-2 mt-3">
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-white hover:bg-red-700 text-red-700 hover:text-white border border-red-200 hover:border-red-700 text-xs font-bold rounded-lg shadow-2xs transition cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Bagikan ke Teman</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyShare}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold rounded-lg border transition cursor-pointer ${
                      copied
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                    title="Salin pesan & tautan aplikasi"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}