'use client';

import React, { useState } from 'react';
import { Stamp, X, Check } from 'lucide-react';
import { RgbColor, StampConfigPayload } from '@/types/pdf';

interface StampModalProps {
  isOpen: boolean;
  totalPages: number;
  currentPage: number;
  onClose: () => void;
  onApplyStamp: (config: StampConfigPayload) => void;
}

interface StampPreset {
  id: string;
  label: string;
  text: string;
  subtext: string;
  color: RgbColor;
  hex: string;
  hasBorder: boolean;
  defaultAngle: number;
  defaultOpacity: number;
  defaultSize: number;
}

const STAMP_PRESETS: StampPreset[] = [
  {
    id: 'approved',
    label: 'APPROVED',
    text: 'APPROVED',
    subtext: new Date().toLocaleDateString('id-ID'),
    color: { r: 0.08, g: 0.5, b: 0.24 },
    hex: '#15803d',
    hasBorder: true,
    defaultAngle: -18,
    defaultOpacity: 0.85,
    defaultSize: 28,
  },
  {
    id: 'confidential',
    label: 'CONFIDENTIAL',
    text: 'CONFIDENTIAL',
    subtext: 'DOKUMEN RAHASIA',
    color: { r: 0.72, g: 0.11, b: 0.11 },
    hex: '#b91c1c',
    hasBorder: true,
    defaultAngle: -35,
    defaultOpacity: 0.35,
    defaultSize: 40,
  },
  {
    id: 'draft',
    label: 'DRAFT',
    text: 'DRAFT',
    subtext: 'UNTUK TINJAUAN',
    color: { r: 0.39, g: 0.45, b: 0.55 },
    hex: '#64748b',
    hasBorder: false,
    defaultAngle: -40,
    defaultOpacity: 0.25,
    defaultSize: 54,
  },
  {
    id: 'paid',
    label: 'LUNAS / PAID',
    text: 'LUNAS',
    subtext: new Date().toLocaleDateString('id-ID'),
    color: { r: 0.11, g: 0.31, b: 0.85 },
    hex: '#1d4ed8',
    hasBorder: true,
    defaultAngle: -15,
    defaultOpacity: 0.85,
    defaultSize: 30,
  },
  {
    id: 'void',
    label: 'VOID / BATAL',
    text: 'VOID',
    subtext: 'TIDAK BERLAKU',
    color: { r: 0.72, g: 0.11, b: 0.11 },
    hex: '#b91c1c',
    hasBorder: true,
    defaultAngle: -25,
    defaultOpacity: 0.75,
    defaultSize: 34,
  },
  {
    id: 'copy',
    label: 'SALINAN / COPY',
    text: 'SALINAN',
    subtext: 'SESUAI ASLINYA',
    color: { r: 0.1, g: 0.1, b: 0.1 },
    hex: '#1e293b',
    hasBorder: true,
    defaultAngle: -20,
    defaultOpacity: 0.55,
    defaultSize: 28,
  },
];

const STAMP_COLORS = [
  { label: 'Merah Stempel', hex: '#b91c1c', value: { r: 0.72, g: 0.11, b: 0.11 } },
  { label: 'Biru Tinta', hex: '#1d4ed8', value: { r: 0.11, g: 0.31, b: 0.85 } },
  { label: 'Hijau Sah', hex: '#15803d', value: { r: 0.08, g: 0.5, b: 0.24 } },
  { label: 'Abu Watermark', hex: '#64748b', value: { r: 0.39, g: 0.45, b: 0.55 } },
  { label: 'Hitam Pekat', hex: '#0f172a', value: { r: 0.06, g: 0.09, b: 0.16 } },
];

export default function StampModal({
  isOpen,
  totalPages,
  currentPage,
  onClose,
  onApplyStamp,
}: StampModalProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('confidential');
  const [text, setText] = useState<string>('CONFIDENTIAL');
  const [subtext, setSubtext] = useState<string>('DOKUMEN RAHASIA');
  const [fontSize, setFontSize] = useState<number>(40);
  const [rotationDeg, setRotationDeg] = useState<number>(-35);
  const [opacity, setOpacity] = useState<number>(0.35);
  const [color, setColor] = useState<{ hex: string; value: RgbColor }>({
    hex: '#b91c1c',
    value: { r: 0.72, g: 0.11, b: 0.11 },
  });
  const [hasBorder, setHasBorder] = useState<boolean>(true);
  const [applyToAllPages, setApplyToAllPages] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleSelectPreset = (preset: StampPreset) => {
    setSelectedPresetId(preset.id);
    setText(preset.text);
    setSubtext(preset.subtext);
    setColor({ hex: preset.hex, value: preset.color });
    setHasBorder(preset.hasBorder);
    setRotationDeg(preset.defaultAngle);
    setOpacity(preset.defaultOpacity);
    setFontSize(preset.defaultSize);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onApplyStamp({
      text: text.trim(),
      subtext: subtext.trim() || undefined,
      fontSize,
      rotationDeg,
      opacity,
      color: color.value,
      hasBorder,
      applyToAllPages,
    });
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full p-5 flex flex-col gap-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 font-bold text-slate-800 text-sm">
            <Stamp className="w-4 h-4 text-red-700" />
            Watermark Teks & Stempel Dokumen
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pilihan Preset Stempel */}
        <div>
          <span className="text-xs font-semibold text-slate-700 block mb-1.5">
            Pilih Preset Stempel Cepat
          </span>
          <div className="grid grid-cols-3 gap-2">
            {STAMP_PRESETS.map((preset) => {
              const active = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border text-left transition cursor-pointer ${
                    active
                      ? 'bg-red-50 border-red-700 text-red-800 ring-1 ring-red-700'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pratinjau Langsung */}
        <div className="relative h-36 bg-slate-100 border border-dashed border-slate-300 rounded-xl flex items-center justify-center overflow-hidden">
          <div
            style={{
              transform: `rotate(${rotationDeg}deg)`,
              opacity,
              color: color.hex,
              borderColor: hasBorder ? color.hex : 'transparent',
              borderWidth: hasBorder ? '3px' : '0px',
            }}
            className="px-4 py-2 rounded flex flex-col items-center justify-center select-none transition-all"
          >
            <span
              style={{ fontSize: `${Math.min(fontSize, 36)}px`, lineHeight: 1 }}
              className="font-bold tracking-wider uppercase"
            >
              {text || 'WATERMARK'}
            </span>
            {subtext && (
              <span className="text-[11px] font-bold tracking-widest mt-1 uppercase">
                {subtext}
              </span>
            )}
          </div>
          <span className="absolute bottom-2 right-2.5 text-[10px] font-medium text-slate-400">
            Pratinjau Tampilan
          </span>
        </div>

        {/* Input Teks Utama & Subteks */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
            Teks Utama Watermark / Stempel
            <input
              type="text"
              required
              maxLength={40}
              value={text}
              onChange={(e) => {
                setSelectedPresetId('custom');
                setText(e.target.value);
              }}
              placeholder="Contoh: CONFIDENTIAL / RAHASIA"
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-red-700 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
            Subteks / Tanggal (Opsional)
            <input
              type="text"
              maxLength={40}
              value={subtext}
              onChange={(e) => {
                setSelectedPresetId('custom');
                setSubtext(e.target.value);
              }}
              placeholder="Contoh: 04/12/2026 atau Divisi IT"
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:border-red-700 focus:outline-none"
            />
          </label>
        </div>

        {/* Slider Transparansi, Kemiringan Diagonal & Ukuran */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="flex flex-col gap-1 font-semibold text-slate-700">
            Transparansi ({Math.round(opacity * 100)}%)
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="accent-red-700"
            />
          </label>

          <label className="flex flex-col gap-1 font-semibold text-slate-700">
            Kemiringan ({rotationDeg}°)
            <input
              type="range"
              min={-90}
              max={90}
              step={5}
              value={rotationDeg}
              onChange={(e) => setRotationDeg(Number(e.target.value))}
              className="accent-red-700"
            />
          </label>

          <label className="flex flex-col gap-1 font-semibold text-slate-700">
            Ukuran Font ({fontSize} pt)
            <input
              type="range"
              min={16}
              max={72}
              step={2}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="accent-red-700"
            />
          </label>
        </div>

        {/* Warna & Bingkai Stempel */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-700">Warna:</span>
            {STAMP_COLORS.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => setColor({ hex: c.hex, value: c.value })}
                style={{ backgroundColor: c.hex }}
                className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                  color.hex === c.hex
                    ? 'ring-2 ring-offset-1 ring-red-700 scale-110 border-white'
                    : 'border-slate-300'
                }`}
                title={c.label}
              />
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={hasBorder}
              onChange={(e) => setHasBorder(e.target.checked)}
              className="accent-red-700 w-4 h-4 rounded"
            />
            Bingkai Kotak Stempel
          </label>
        </div>

        {/* Cakupan Halaman (1 Halaman vs Seluruh Halaman) */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row gap-3 text-xs">
          <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer flex-1">
            <input
              type="radio"
              name="stampScope"
              checked={!applyToAllPages}
              onChange={() => setApplyToAllPages(false)}
              className="accent-red-700"
            />
            Halaman ini saja (Hal {currentPage})
          </label>

          <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer flex-1">
            <input
              type="radio"
              name="stampScope"
              checked={applyToAllPages}
              onChange={() => setApplyToAllPages(true)}
              className="accent-red-700"
            />
            Seluruh halaman sekaligus ({totalPages} hal)
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-red-700 hover:bg-red-800 text-white rounded-lg transition cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Terapkan ke Dokumen
          </button>
        </div>
      </form>
    </div>
  );
}