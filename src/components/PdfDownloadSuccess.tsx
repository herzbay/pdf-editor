'use client';

import React from 'react';
import {
  Download,
  CheckCircle2,
  FilePlus2,
  ShieldCheck,
  FileText,
  Lock,
} from 'lucide-react';

interface PdfDownloadSuccessProps {
  fileName: string;
  downloadUrl: string;
  editedCount: number;
  onStartNewFile: () => void;
}

export default function PdfDownloadSuccess({
  fileName,
  downloadUrl,
  editedCount,
  onStartNewFile,
}: PdfDownloadSuccessProps) {
  const outputFileName = `edited_${fileName}`;

  const handleDownloadClick = () => {
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = outputFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top Navbar */}
      <nav className="border-b border-red-100 bg-white px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-red-700 rounded-lg flex items-center justify-center text-white font-bold text-xs tracking-wider shadow-sm">
              PDF
            </div>
            <span className="font-bold text-lg text-slate-900 tracking-tight">
              Edit PDF Text <span className="text-red-700">Gratis!</span>
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 px-3 py-1.5 rounded-full">
            <Lock className="w-3.5 h-3.5 text-red-700" />
            Dokumen Terkunci & Siap Diunduh
          </div>
        </div>
      </nav>

      {/* Main Download Card */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <div className="max-w-lg w-full bg-white border border-red-100 rounded-2xl p-8 sm:p-10 text-center shadow-lg">
          <div className="w-16 h-16 bg-green-50 text-green-600 border border-green-200 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
            PDF Berhasil Disimpan!
          </h1>

          <p className="text-sm sm:text-base text-slate-600 mb-6 leading-relaxed">
            Perubahan Anda telah dikompilasi dan dikunci untuk menjaga keutuhan struktur dokumen. Silakan unduh file hasil editan Anda di bawah ini.
          </p>

          {/* Info File */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-7 flex items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 bg-red-700 text-white rounded-lg flex items-center justify-center font-bold text-xs shrink-0">
                PDF
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  {outputFileName}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-red-700" />
                  {editedCount > 0
                    ? `${editedCount} bagian teks diperbarui`
                    : 'Dokumen siap diunduh'}
                </p>
              </div>
            </div>
          </div>

          {/* Tombol Utama: Download PDF */}
          <button
            onClick={handleDownloadClick}
            className="w-full flex items-center justify-center gap-2.5 px-6 py-3.5 bg-red-700 hover:bg-red-800 text-white font-bold text-base rounded-xl shadow-md transition-all cursor-pointer mb-4"
          >
            <Download className="w-5 h-5" />
            Download PDF
          </button>

          {/* Tombol Mulai File Baru (Tanpa Opsi Kembali ke Editor Sebelumnya) */}
          <button
            onClick={onStartNewFile}
            className="w-full flex items-center justify-center gap-2 px-5 py-2.5 bg-white hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-200 hover:border-red-200 font-semibold text-sm rounded-xl transition cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Edit Dokumen PDF Lain
          </button>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-red-700 shrink-0" />
            <span>File dibuat secara lokal di browser dan tidak disimpan di server.</span>
          </div>
        </div>
      </main>
    </div>
  );
}