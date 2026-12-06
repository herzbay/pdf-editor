'use client';

import React, { useState } from 'react';
import {
  BadgeCheck,
  Download,
  ArrowLeft,
  FilePlus2,
  Share2,
  Copy,
  Check,
  Send,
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
    ? `editinPDF_${resolvedName}`
    : `editinPDF_${resolvedName}.pdf`;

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
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header Gradasi Hijau Tenang Tanpa Glow */}
        <div className="relative bg-gradient-to-br from-emerald-800 via-emerald-700 to-emerald-600 px-6 pt-7 pb-6 text-center text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="absolute top-4 right-4 p-1.5 rounded-full bg-emerald-900/50 hover:bg-emerald-900/80 text-emerald-100 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-14 h-14 mx-auto mb-3.5 rounded-2xl bg-emerald-900/45 border border-emerald-400/30 text-white flex items-center justify-center">
            <BadgeCheck className="w-8 h-8 stroke-[2]" />
          </div>

          <h2 className="text-xl sm:text-[22px] font-extrabold tracking-tight text-white">
            PDF Berhasil Disimpan
          </h2>
          <p className="text-emerald-100/95 text-xs sm:text-sm mt-1 max-w-xs mx-auto leading-relaxed">
            Dokumen Anda telah selesai diproses dan siap diunduh ke perangkat.
          </p>
        </div>

        {/* Body Kartu */}
        <div className="p-5 sm:p-6 flex flex-col gap-4">
          {/* Ringkasan File Output dengan Logo editinPDF */}
          <div className="flex items-center gap-3.5 bg-slate-50/90 border border-slate-200/80 rounded-2xl px-4 py-3.5">
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/90 p-1.5 flex items-center justify-center shrink-0">
              <img
                src="/logoEditinPDF.png"
                alt="Logo editinPDF"
                width={28}
                height={28}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p
                title={outputFileName}
                className="text-xs sm:text-sm font-bold text-slate-900 truncate"
              >
                {outputFileName}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-600" />
                <p className="text-[11px] font-medium text-slate-500">
                  {editedCount > 0
                    ? `${editedCount} perubahan diterapkan`
                    : 'Siap diunduh'}
                </p>
              </div>
            </div>
            <span className="text-[10px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-100 shrink-0">
              PDF
            </span>
          </div>

          {/* Area Tombol Aksi */}
          <div className="flex flex-col gap-2.5">
            {/* 1. Button Utama Panjang: Unduh Hasil PDF */}
            <a
              href={downloadUrl}
              download={outputFileName}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 bg-red-700 hover:bg-red-800 active:scale-[0.99] text-white font-bold text-sm rounded-xl transition cursor-pointer"
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
              <span>Unduh Hasil PDF</span>
            </a>

            {/* 2. Dua Button Sejajar: Kembali ke Editor & Ganti File */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200/90 hover:border-slate-300 font-semibold text-xs sm:text-sm rounded-xl transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0 text-slate-500" />
                <span>Kembali ke Editor</span>
              </button>

              <button
                type="button"
                onClick={handleResetAction}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-slate-100/90 hover:bg-red-50 text-slate-700 hover:text-red-700 border border-transparent hover:border-red-200 font-semibold text-xs sm:text-sm rounded-xl transition cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4 shrink-0" />
                <span>Ganti File</span>
              </button>
            </div>
          </div>

          {/* Kartu Rekomendasi ke Teman dengan Outline Biru */}
          <div className="rounded-2xl bg-blue-50/45 border border-blue-200/90 p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-white border border-blue-200 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                <Send className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  Bantu Temanmu Edit PDF Lebih Cepat
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed mt-1">
                  Merasa terbantu dengan{' '}
                  <span className="font-semibold text-slate-800">editinPDF</span>?
                  Bagikan aplikasi gratis ini ke teman kuliah, rekan kerja, atau
                  keluarga agar urusan dokumen mereka ikut beres dalam hitungan
                  detik.
                </p>

                <div className="flex items-center gap-2 mt-3">
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-white hover:bg-blue-600 text-slate-800 hover:text-white border border-blue-200/90 hover:border-blue-600 text-xs font-semibold rounded-xl transition cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Bagikan ke Teman</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyShare}
                    className={`flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-xl border transition cursor-pointer ${
                      copied
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white hover:bg-blue-50 text-slate-700 border-blue-200/90'
                    }`}
                    title="Salin pesan & tautan aplikasi"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Tersalin</span>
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