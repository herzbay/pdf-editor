'use client';

import React, { useEffect, useState } from 'react';
import PdfDropzone from '@/components/PdfDropzone';
import PdfEditorWorkspace from '@/components/PdfEditorWorkspace';
import PdfDownloadSuccess from '@/components/PdfDownloadSuccess';

type AppStep = 'upload' | 'edit' | 'ready';

export default function HomePage() {
  const [step, setStep] = useState<AppStep>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [editedCount, setEditedCount] = useState<number>(0);

  // Cegah tombol Back browser membuka kembali sesi edit setelah PDF disimpan
  useEffect(() => {
    if (step !== 'ready') return;

    window.history.pushState(null, '', window.location.href);
    const handlePopState = () => {
      window.history.pushState(null, '', window.location.href);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [step]);

  const handleFileSelect = (file: File) => {
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }
    setSelectedFile(file);
    setEditedCount(0);
    setStep('edit');
  };

  const handleSaveComplete = (url: string, count: number) => {
    // Hapus referensi file mentah dari state edit agar tidak bisa diubah ulang
    setDownloadUrl(url);
    setEditedCount(count);
    setStep('ready');
  };

  const handleStartNewFile = () => {
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
    }
    setDownloadUrl(null);
    setSelectedFile(null);
    setEditedCount(0);
    setStep('upload');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {step === 'upload' && <PdfDropzone onFileSelect={handleFileSelect} />}

      {step === 'edit' && selectedFile && (
        <PdfEditorWorkspace
          file={selectedFile}
          onResetFile={handleStartNewFile}
          onSaveComplete={handleSaveComplete}
        />
      )}

      {step === 'ready' && selectedFile && downloadUrl && (
        <PdfDownloadSuccess
          fileName={selectedFile.name}
          downloadUrl={downloadUrl}
          editedCount={editedCount}
          onStartNewFile={handleStartNewFile}
        />
      )}
    </div>
  );
}