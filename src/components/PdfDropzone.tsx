'use client';

import React, { useCallback, useRef, useState } from 'react';
import { UploadCloud, FileText, AlertCircle } from 'lucide-react';

interface PdfDropzoneProps {
  onFileSelected: (file: File) => void;
  lang: 'id' | 'en';
}

const DROPZONE_TEXT = {
  id: {
    invalidFile: 'Harap pilih file berformat PDF (.pdf) yang valid.',
    dragActive: 'Lepaskan file PDF Anda di sini',
    idleTitle: 'Tarik & lepas file PDF di sini, atau klik untuk memilih',
    idleSubtitleLine1: 'Semua proses berjalan langsung di browser Anda.',
    idleSubtitleLine2: 'File tidak pernah diunggah ke server mana pun.',
    selectBtn: 'Pilih File PDF',
  },
  en: {
    invalidFile: 'Please select a valid PDF (.pdf) file.',
    dragActive: 'Drop your PDF file here',
    idleTitle: 'Drag & drop your PDF file here, or click to browse',
    idleSubtitleLine1: 'Everything runs locally inside your browser.',
    idleSubtitleLine2: 'Your files are never uploaded to any server.',
    selectBtn: 'Choose PDF File',
  },
} as const;

export default function PdfDropzone({ onFileSelected, lang }: PdfDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const t = DROPZONE_TEXT[lang];

  const validateAndSelect = useCallback(
    (file: File | undefined) => {
      setErrorMsg(null);
      if (!file) return;
      if (
        file.type !== 'application/pdf' &&
        !file.name.toLowerCase().endsWith('.pdf')
      ) {
        setErrorMsg(t.invalidFile);
        return;
      }
      onFileSelected(file);
    },
    [onFileSelected, t.invalidFile]
  );

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    validateAndSelect(droppedFile);
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`group relative cursor-pointer rounded-2xl border-2 border-dashed p-7 sm:p-10 text-center transition-all duration-200 ${
          isDragging
            ? 'border-red-700 bg-red-50/70 scale-[1.01]'
            : 'border-slate-300 bg-white hover:border-red-600 hover:bg-red-50/25 shadow-sm hover:shadow-md'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => validateAndSelect(e.target.files?.[0])}
        />

        <div className="mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-xl bg-red-50 text-red-700 border border-red-100 group-hover:bg-red-700 group-hover:text-white transition-colors">
          <UploadCloud className="h-7 w-7" />
        </div>

        <h3 className="text-base sm:text-lg font-bold text-slate-900">
          {isDragging ? t.dragActive : t.idleTitle}
        </h3>

        <p className="mt-1.5 text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
          {t.idleSubtitleLine1}
          <br />
          {t.idleSubtitleLine2}
        </p>

        <div className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-700 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs group-hover:bg-red-800 transition">
          <FileText className="h-4 w-4" />
          <span>{t.selectBtn}</span>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}