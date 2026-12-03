'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  PenTool,
  Type,
  Eraser,
  Check,
  X,
  Bookmark,
  Trash2,
} from 'lucide-react';

interface SignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplySignature: (dataUrl: string, width: number, height: number) => void;
}

const INK_COLORS = [
  { label: 'Hitam', hex: '#0F172A' },
  { label: 'Biru Tinta', hex: '#1E3A8A' },
  { label: 'Merah', hex: '#B91C1C' },
];

const PEN_WIDTHS = [
  { label: 'Tipis', value: 2 },
  { label: 'Sedang', value: 3.2 },
  { label: 'Tebal', value: 4.8 },
];

const SIGNATURE_FONTS = [
  {
    id: 'cursive-classic',
    label: 'Klasik',
    cssFont: 'italic 54px "Brush Script MT", "Segoe Script", "Apple Chancery", Georgia, serif',
  },
  {
    id: 'serif-formal',
    label: 'Formal',
    cssFont: 'italic bold 46px "Times New Roman", Georgia, serif',
  },
  {
    id: 'script-modern',
    label: 'Kaligrafi',
    cssFont: 'italic 50px "Lucida Handwriting", "Comic Sans MS", cursive',
  },
];

const STORAGE_KEY = 'pdf_editor_saved_signatures_v1';

// Memangkas ruang kosong transparan di sekeliling tanda tangan agar pas saat di-resize
function trimTransparentCanvas(sourceCanvas: HTMLCanvasElement): {
  dataUrl: string;
  width: number;
  height: number;
} | null {
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) return null;

  const { width, height } = sourceCanvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let hasPixel = false;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 10) {
        hasPixel = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!hasPixel) return null;

  const padding = 12;
  const cropX = Math.max(0, minX - padding);
  const cropY = Math.max(0, minY - padding);
  const cropW = Math.min(width - cropX, maxX - minX + padding * 2);
  const cropH = Math.min(height - cropY, maxY - minY + padding * 2);

  const trimmedCanvas = document.createElement('canvas');
  trimmedCanvas.width = cropW;
  trimmedCanvas.height = cropH;
  const trimmedCtx = trimmedCanvas.getContext('2d');
  if (!trimmedCtx) return null;

  trimmedCtx.drawImage(
    sourceCanvas,
    cropX,
    cropY,
    cropW,
    cropH,
    0,
    0,
    cropW,
    cropH
  );

  return {
    dataUrl: trimmedCanvas.toDataURL('image/png'),
    width: cropW,
    height: cropH,
  };
}

export default function SignatureModal({
  isOpen,
  onClose,
  onApplySignature,
}: SignatureModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const [activeTab, setActiveTab] = useState<'draw' | 'type'>('draw');
  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0].hex);
  const [penWidth, setPenWidth] = useState<number>(PEN_WIDTHS[1].value);
  const [hasStrokes, setHasStrokes] = useState<boolean>(false);

  const [typedName, setTypedName] = useState<string>('');
  const [selectedFontIdx, setSelectedFontIdx] = useState<number>(0);

  const [saveToBrowser, setSaveToBrowser] = useState<boolean>(true);
  const [savedSignatures, setSavedSignatures] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedSignatures(parsed);
      }
    } catch {
      // Abaikan jika localStorage diblokir browser
    }
  }, [isOpen]);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStrokes(false);
  };

  useEffect(() => {
    if (isOpen && activeTab === 'draw') {
      setTimeout(() => {
        clearCanvas();
      }, 20);
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const getCanvasCoordinates = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasCoordinates(e);
    if (!pt) return;

    isDrawingRef.current = true;
    lastPointRef.current = pt;
    setHasStrokes(true);

    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.fillStyle = inkColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, penWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const pt = getCanvasCoordinates(e);
    if (!pt) return;

    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = penWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
    lastPointRef.current = pt;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const persistSignatureToStorage = (dataUrl: string) => {
    if (!saveToBrowser) return;
    try {
      const updated = [dataUrl, ...savedSignatures.filter((s) => s !== dataUrl)].slice(0, 4);
      setSavedSignatures(updated);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Abaikan jika penuh
    }
  };

  const handleRemoveSavedSignature = (targetUrl: string) => {
    const updated = savedSignatures.filter((s) => s !== targetUrl);
    setSavedSignatures(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Abaikan
    }
  };

  const handleUseSavedSignature = (dataUrl: string) => {
    const img = new Image();
    img.onload = () => {
      onApplySignature(dataUrl, img.naturalWidth, img.naturalHeight);
      onClose();
    };
    img.src = dataUrl;
  };

  const handleConfirm = () => {
    if (activeTab === 'draw') {
      if (!canvasRef.current || !hasStrokes) return;
      const trimmed = trimTransparentCanvas(canvasRef.current);
      if (!trimmed) return;

      persistSignatureToStorage(trimmed.dataUrl);
      onApplySignature(trimmed.dataUrl, trimmed.width, trimmed.height);
      onClose();
    } else {
      const cleanText = typedName.trim();
      if (!cleanText) return;

      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = 720;
      tempCanvas.height = 220;
      const ctx = tempCanvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
      ctx.fillStyle = inkColor;
      ctx.font = SIGNATURE_FONTS[selectedFontIdx].cssFont;
      ctx.textBaseline = 'middle';
      ctx.fillText(cleanText, 24, tempCanvas.height / 2);

      const trimmed = trimTransparentCanvas(tempCanvas);
      if (!trimmed) return;

      persistSignatureToStorage(trimmed.dataUrl);
      onApplySignature(trimmed.dataUrl, trimmed.width, trimmed.height);
      onClose();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-5 flex flex-col gap-4"
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 font-bold text-slate-800 text-sm">
            <PenTool className="w-4 h-4 text-red-700" />
            Buat Tanda Tangan Digital
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tanda Tangan Tersimpan (Jika Ada) */}
        {savedSignatures.length > 0 && (
          <div className="flex flex-col gap-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
            <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <Bookmark className="w-3 h-3 text-red-700" />
              Tanda Tangan Tersimpan (Ketuk untuk langsung tempel):
            </span>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {savedSignatures.map((sigUrl, idx) => (
                <div
                  key={idx}
                  className="relative group shrink-0 bg-white border border-slate-300 hover:border-red-700 rounded-lg p-1.5 flex items-center justify-center h-12 min-w-[84px] cursor-pointer transition"
                  onClick={() => handleUseSavedSignature(sigUrl)}
                >
                  <img
                    src={sigUrl}
                    alt={`Tanda tangan ${idx + 1}`}
                    className="max-h-9 w-auto object-contain"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveSavedSignature(sigUrl);
                    }}
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-700 text-white rounded-full flex items-center justify-center opacity-90 hover:opacity-100"
                    title="Hapus tanda tangan tersimpan"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab Switch: Gambar vs Ketik Nama */}
        <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('draw')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
              activeTab === 'draw'
                ? 'bg-white text-red-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            Gambar Langsung
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('type')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
              activeTab === 'type'
                ? 'bg-white text-red-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            Ketik Nama
          </button>
        </div>

        {/* Pengaturan Warna Tinta & Ketebalan */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-600 font-medium">Warna Tinta:</span>
            {INK_COLORS.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => setInkColor(c.hex)}
                style={{ backgroundColor: c.hex }}
                className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                  inkColor === c.hex
                    ? 'ring-2 ring-offset-1 ring-red-700 scale-110 border-white'
                    : 'border-slate-300'
                }`}
                title={c.label}
              />
            ))}
          </div>

          {activeTab === 'draw' ? (
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-md p-0.5">
              {PEN_WIDTHS.map((pw) => (
                <button
                  key={pw.label}
                  type="button"
                  onClick={() => setPenWidth(pw.value)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition cursor-pointer ${
                    penWidth === pw.value
                      ? 'bg-red-700 text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {pw.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-md p-0.5">
              {SIGNATURE_FONTS.map((f, idx) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFontIdx(idx)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition cursor-pointer ${
                    selectedFontIdx === idx
                      ? 'bg-red-700 text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Area Kanvas Tanda Tangan / Input Ketik Nama */}
        {activeTab === 'draw' ? (
          <div className="relative border-2 border-dashed border-slate-300 rounded-xl bg-slate-50/70 overflow-hidden">
            <canvas
              ref={canvasRef}
              width={640}
              height={240}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={{ touchAction: 'none' }}
              className="w-full h-44 block cursor-crosshair"
            />
            {!hasStrokes && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-xs text-slate-400">
                Goreskan tanda tangan Anda di area ini
              </div>
            )}
            <div className="absolute bottom-6 left-8 right-8 border-b border-slate-300/80 pointer-events-none" />
            {hasStrokes && (
              <button
                type="button"
                onClick={clearCanvas}
                className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-white/90 hover:bg-red-50 text-red-700 border border-slate-200 rounded-md shadow-2xs cursor-pointer"
              >
                <Eraser className="w-3 h-3" />
                Ulangi
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <input
              type="text"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              placeholder="Ketik nama lengkap Anda..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-red-700 text-slate-900"
            />
            <div className="h-28 border border-slate-200 rounded-xl bg-slate-50 flex items-center justify-center px-4 overflow-hidden">
              {typedName.trim() ? (
                <span
                  style={{
                    font: SIGNATURE_FONTS[selectedFontIdx].cssFont,
                    color: inkColor,
                  }}
                  className="truncate max-w-full select-none"
                >
                  {typedName}
                </span>
              ) : (
                <span className="text-xs text-slate-400">
                  Pratinjau tanda tangan akan muncul di sini
                </span>
              )}
            </div>
          </div>
        )}

        {/* Opsi Simpan di Browser */}
        <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={saveToBrowser}
            onChange={(e) => setSaveToBrowser(e.target.checked)}
            className="accent-red-700 rounded"
          />
          Simpan tanda tangan di browser ini untuk dipakai kembali nanti
        </label>

        {/* Footer Tombol Aksi */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={activeTab === 'draw' ? !hasStrokes : !typedName.trim()}
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-red-700 hover:bg-red-800 disabled:opacity-40 text-white rounded-lg transition cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Tempel Tanda Tangan
          </button>
        </div>
      </div>
    </div>
  );
}