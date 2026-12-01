'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  Save,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  RotateCw,
  Undo2,
  Redo2,
  Maximize2,
  FilePlus2,
  Loader2,
  Bold,
  Italic,
  Minus,
  Plus,
  Type,
} from 'lucide-react';
import {
  DetectedFontFamily,
  TextItemOverlay,
  TextSegment,
} from '@/types/pdf';
import { loadPdfDocument, renderPageAndExtractText } from '@/lib/pdfParser';
import { exportEditedPdf } from '@/lib/pdfExporter';
import {
  applyStyleToRange,
  getStyleAtSelection,
  updateSegmentsText,
} from '@/lib/segmentUtils';

interface PdfEditorWorkspaceProps {
  file: File;
  onResetFile: () => void;
  onSaveComplete: (downloadUrl: string, editedCount: number) => void;
}

interface EditorSnapshot {
  pagesOverlays: Record<number, TextItemOverlay[]>;
  pageRotations: Record<number, number>;
}

const TEXT_COLORS = [
  { label: 'Hitam', value: { r: 0, g: 0, b: 0 }, hex: '#000000' },
  { label: 'Abu Gelap', value: { r: 0.25, g: 0.25, b: 0.25 }, hex: '#404040' },
  { label: 'Biru Navy', value: { r: 0.08, g: 0.22, b: 0.55 }, hex: '#14388C' },
  { label: 'Merah Tua', value: { r: 0.72, g: 0.11, b: 0.11 }, hex: '#B91C1C' },
];

function getCssFontFamily(family: DetectedFontFamily): string {
  if (family === 'serif') return '"Times New Roman", Times, Georgia, serif';
  if (family === 'mono') return '"Courier New", Courier, monospace';
  return 'Arial, Helvetica, sans-serif';
}

function getSelectionOffsets(root: HTMLElement): { start: number; end: number } {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return { start: 0, end: 0 };

  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) {
    return { start: 0, end: 0 };
  }

  const preStartRange = range.cloneRange();
  preStartRange.selectNodeContents(root);
  preStartRange.setEnd(range.startContainer, range.startOffset);
  const start = preStartRange.toString().length;

  const preEndRange = range.cloneRange();
  preEndRange.selectNodeContents(root);
  preEndRange.setEnd(range.endContainer, range.endOffset);
  const end = preEndRange.toString().length;

  return { start, end };
}

function restoreSelectionOffsets(root: HTMLElement, start: number, end: number) {
  const selection = window.getSelection();
  if (!selection) return;

  const range = document.createRange();
  let charIndex = 0;
  let startNode: Node | null = null;
  let startOffset = 0;
  let endNode: Node | null = null;
  let endOffset = 0;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  let currentNode = walker.nextNode();

  while (currentNode) {
    const textLen = currentNode.textContent?.length || 0;
    const nextCharIndex = charIndex + textLen;

    if (!startNode && start >= charIndex && start <= nextCharIndex) {
      startNode = currentNode;
      startOffset = start - charIndex;
    }
    if (!endNode && end >= charIndex && end <= nextCharIndex) {
      endNode = currentNode;
      endOffset = end - charIndex;
    }

    charIndex = nextCharIndex;
    currentNode = walker.nextNode();
  }

  if (startNode && endNode) {
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    selection.removeAllRanges();
    selection.addRange(range);
  } else {
    range.selectNodeContents(root);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }
}

function cloneOverlaysMap(
  map: Record<number, TextItemOverlay[]>
): Record<number, TextItemOverlay[]> {
  const cloned: Record<number, TextItemOverlay[]> = {};
  for (const [pageKey, items] of Object.entries(map)) {
    cloned[Number(pageKey)] = items.map((item) => ({
      ...item,
      segments: item.segments.map((seg) => ({
        ...seg,
        textColor: { ...seg.textColor },
      })),
    }));
  }
  return cloned;
}

export default function PdfEditorWorkspace({
  file,
  onResetFile,
  onSaveComplete,
}: PdfEditorWorkspaceProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mainContainerRef = useRef<HTMLElement | null>(null);
  const editableRef = useRef<HTMLDivElement | null>(null);
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [originalBuffer, setOriginalBuffer] = useState<ArrayBuffer | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>('1');
  const [scale, setScale] = useState<number>(1.35);

  const [pagesOverlays, setPagesOverlays] = useState<Record<number, TextItemOverlay[]>>({});
  const [pageRotations, setPageRotations] = useState<Record<number, number>>({});

  // Undo & Redo History Stacks
  const [pastHistory, setPastHistory] = useState<EditorSnapshot[]>([]);
  const [futureHistory, setFutureHistory] = useState<EditorSnapshot[]>([]);

  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });

  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Sinkronkan input teks halaman setiap kali currentPage berubah
  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  useEffect(() => {
    let isMounted = true;
    async function initPdf() {
      const buffer = await file.arrayBuffer();
      const bufferForPdfJs = buffer.slice(0);
      const bufferForPdfLib = buffer.slice(0);

      const doc = await loadPdfDocument(bufferForPdfJs);
      if (isMounted) {
        setOriginalBuffer(bufferForPdfLib);
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
        setPastHistory([]);
        setFutureHistory([]);
        setPageRotations({});
      }
    }
    initPdf();
    return () => {
      isMounted = false;
    };
  }, [file]);

  const currentRotation = pageRotations[currentPage] || 0;

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;

    let isCancelled = false;
    async function renderCurrentPage() {
      setIsRendering(true);
      try {
        const extracted = await renderPageAndExtractText(
          pdfDoc!,
          currentPage,
          canvasRef.current!,
          scale,
          currentRotation
        );

        if (!isCancelled) {
          setPagesOverlays((prev) => {
            const existing = prev[currentPage];
            if (!existing) {
              return { ...prev, [currentPage]: extracted };
            }
            const merged = extracted.map((newItem) => {
              const oldItem = existing.find((o) => o.id === newItem.id);
              if (oldItem && oldItem.isEdited) {
                return {
                  ...newItem,
                  segments: oldItem.segments,
                  isEdited: true,
                };
              }
              return newItem;
            });
            return { ...prev, [currentPage]: merged };
          });
        }
      } catch (err) {
        console.error('Gagal merender halaman:', err);
      } finally {
        if (!isCancelled) setIsRendering(false);
      }
    }

    renderCurrentPage();
    return () => {
      isCancelled = true;
    };
  }, [pdfDoc, currentPage, scale, currentRotation]);

  // Simpan snapshot ke riwayat Undo sebelum melakukan perubahan baru
  const pushHistory = useCallback(() => {
    setPastHistory((prev) => [
      ...prev.slice(-29), // Simpan hingga 30 langkah terakhir
      {
        pagesOverlays: cloneOverlaysMap(pagesOverlays),
        pageRotations: { ...pageRotations },
      },
    ]);
    setFutureHistory([]);
  }, [pagesOverlays, pageRotations]);

  // Undo: kembali ke perubahan sebelumnya
  const handleUndo = useCallback(() => {
    if (pastHistory.length === 0) return;
    const previous = pastHistory[pastHistory.length - 1];
    const currentSnapshot: EditorSnapshot = {
      pagesOverlays: cloneOverlaysMap(pagesOverlays),
      pageRotations: { ...pageRotations },
    };

    setPastHistory((prev) => prev.slice(0, -1));
    setFutureHistory((prev) => [currentSnapshot, ...prev]);
    setPagesOverlays(previous.pagesOverlays);
    setPageRotations(previous.pageRotations);
    setActiveItemId(null);
  }, [pastHistory, pagesOverlays, pageRotations]);

  // Redo: maju kembali ke perubahan setelahnya
  const handleRedo = useCallback(() => {
    if (futureHistory.length === 0) return;
    const next = futureHistory[0];
    const currentSnapshot: EditorSnapshot = {
      pagesOverlays: cloneOverlaysMap(pagesOverlays),
      pageRotations: { ...pageRotations },
    };

    setFutureHistory((prev) => prev.slice(1));
    setPastHistory((prev) => [...prev, currentSnapshot]);
    setPagesOverlays(next.pagesOverlays);
    setPageRotations(next.pageRotations);
    setActiveItemId(null);
  }, [futureHistory, pagesOverlays, pageRotations]);

  // Keyboard shortcut Ctrl+Z / Ctrl+Y saat tidak sedang mengetik di dalam kotak teks
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeItemId) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeItemId, handleUndo, handleRedo]);

  // Fit to Page: sesuaikan skala otomatis agar seluruh halaman muat di layar
  const handleFitToPage = async () => {
    if (!pdfDoc || !mainContainerRef.current) return;
    const page = await pdfDoc.getPage(currentPage);
    const totalRotation = (page.rotate + currentRotation) % 360;
    const unscaledViewport = page.getViewport({ scale: 1, rotation: totalRotation });

    const containerWidth = mainContainerRef.current.clientWidth - 64;
    const containerHeight = mainContainerRef.current.clientHeight - 64;

    const scaleX = containerWidth / unscaledViewport.width;
    const scaleY = containerHeight / unscaledViewport.height;
    const optimalScale = Math.max(0.5, Math.min(scaleX, scaleY, 2.5));

    setScale(Number(optimalScale.toFixed(2)));
  };

  // Rotate Page 90 derajat searah jarum jam
  const handleRotatePage = () => {
    pushHistory();
    setActiveItemId(null);
    setPageRotations((prev) => ({
      ...prev,
      [currentPage]: ((prev[currentPage] || 0) + 90) % 360,
    }));
  };

  // Lompat ke nomor halaman yang diketik pengguna
  const handlePageJumpSubmit = () => {
    const parsed = parseInt(pageInput, 10);
    if (!isNaN(parsed) && numPages > 0) {
      const clamped = Math.min(Math.max(1, parsed), numPages);
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      setActiveItemId(null);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const currentOverlays = pagesOverlays[currentPage] || [];
  const activeItem = currentOverlays.find((item) => item.id === activeItemId) || null;

  useEffect(() => {
    if (activeItemId && editableRef.current) {
      editableRef.current.focus();
      if (pendingSelectionRef.current) {
        restoreSelectionOffsets(
          editableRef.current,
          pendingSelectionRef.current.start,
          pendingSelectionRef.current.end
        );
        pendingSelectionRef.current = null;
      }
    }
  }, [activeItemId, pagesOverlays]);

  const syncSelection = () => {
    if (!editableRef.current) return;
    const offsets = getSelectionOffsets(editableRef.current);
    setSelectionRange(offsets);
  };

  const handleEditableInput = (id: string) => {
    if (!editableRef.current) return;
    pushHistory();

    const currentOffsets = getSelectionOffsets(editableRef.current);
    const rawText = (editableRef.current.textContent || '').replace(/\r?\n/g, ' ');

    pendingSelectionRef.current = currentOffsets;
    setSelectionRange(currentOffsets);

    setPagesOverlays((prev) => ({
      ...prev,
      [currentPage]: prev[currentPage].map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          segments: updateSegmentsText(item.segments, rawText),
          isEdited: true,
        };
      }),
    }));
  };

  const handleApplyStyleToSelection = (
    stylePatch:
      | Partial<Omit<TextSegment, 'text'>>
      | ((seg: TextSegment) => Partial<Omit<TextSegment, 'text'>>)
  ) => {
    if (!activeItem) return;
    pushHistory();

    const { start, end } = selectionRange;
    pendingSelectionRef.current = { start, end };

    setPagesOverlays((prev) => ({
      ...prev,
      [currentPage]: prev[currentPage].map((item) => {
        if (item.id !== activeItem.id) return item;
        return {
          ...item,
          segments: applyStyleToRange(item.segments, start, end, stylePatch),
          isEdited: true,
        };
      }),
    }));
  };

  // Reset semua perubahan ke kondisi awal
  const handleResetAll = () => {
    pushHistory();
    setActiveItemId(null);
    setPageRotations({});
    if (pdfDoc && canvasRef.current) {
      renderPageAndExtractText(pdfDoc, currentPage, canvasRef.current, scale, 0).then(
        (freshOverlays) => {
          setPagesOverlays({ [currentPage]: freshOverlays });
        }
      );
    }
  };

const handleSavePdf = async () => {
    if (!originalBuffer) return;
    setIsExporting(true);
    try {
      const allEditedItems = Object.values(pagesOverlays).flat();
      const totalChanges = allEditedItems.filter((i) => i.isEdited).length;
      const pdfBytes = await exportEditedPdf(
        originalBuffer,
        allEditedItems,
        pageRotations
      );

      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      // Kirim hasil ke halaman Download & kunci sesi editor
      onSaveComplete(url, totalChanges);
    } catch (error) {
      console.error('Gagal menyimpan PDF:', error);
      alert('Terjadi kesalahan saat menyimpan PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const editedCount = Object.values(pagesOverlays)
    .flat()
    .filter((i) => i.isEdited).length;

  const activeStyle = activeItem
    ? getStyleAtSelection(activeItem.segments, selectionRange.start, selectionRange.end)
    : null;

  const hasTextSelection = selectionRange.start !== selectionRange.end;

  return (
    <div className="flex flex-col h-screen bg-slate-100">
      {/* Top Navbar */}
      <header className="bg-white border-b border-red-100 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-xs z-30">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-red-700 rounded-lg flex items-center justify-center text-white font-bold text-[11px] tracking-wider shrink-0">
            PDF
          </div>
          <button
            onClick={onResetFile}
            className="flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-red-700 px-2.5 py-1.5 rounded-lg hover:bg-red-50 transition"
          >
            <FilePlus2 className="w-4 h-4" />
            Ganti File
          </button>
          <div className="h-5 w-[1px] bg-slate-200" />
          <span className="text-sm font-semibold text-slate-800 truncate max-w-[160px]">
            {file.name}
          </span>
          {editedCount > 0 && (
            <span className="hidden sm:inline-block text-xs bg-red-100 text-red-800 px-2.5 py-0.5 rounded-full font-semibold">
              {editedCount} diubah
            </span>
          )}
        </div>

        {/* Kontrol Navigasi Halaman (Input Langsung), Zoom, Fit to Page & Rotate */}
        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 p-1 rounded-lg">
          <button
            disabled={currentPage <= 1}
            onClick={() => {
              setActiveItemId(null);
              setCurrentPage((p) => p - 1);
            }}
            className="p-1.5 rounded hover:bg-white hover:text-red-700 disabled:opacity-40 transition"
            title="Halaman Sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Input Nomor Halaman Langsung */}
          <div className="flex items-center gap-1 px-1 text-xs font-semibold text-slate-700">
            <span>Hal</span>
            <input
              type="text"
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                  handlePageJumpSubmit();
                }
              }}
              onBlur={handlePageJumpSubmit}
              aria-label="Nomor Halaman"
              className="w-10 text-center bg-white border border-slate-300 focus:border-red-700 focus:outline-none rounded py-0.5 text-xs font-bold text-slate-900"
            />
            <span>/ {numPages || 1}</span>
          </div>

          <button
            disabled={currentPage >= numPages}
            onClick={() => {
              setActiveItemId(null);
              setCurrentPage((p) => p + 1);
            }}
            className="p-1.5 rounded hover:bg-white hover:text-red-700 disabled:opacity-40 transition"
            title="Halaman Berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="h-4 w-[1px] bg-slate-300 mx-1" />

          {/* Zoom Controls */}
          <button
            onClick={() => setScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))))}
            className="p-1.5 rounded hover:bg-white hover:text-red-700 transition"
            title="Perkecil (Zoom Out)"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold px-1 text-slate-700 min-w-[42px] text-center">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={() => setScale((s) => Math.min(3, Number((s + 0.25).toFixed(2))))}
            className="p-1.5 rounded hover:bg-white hover:text-red-700 transition"
            title="Perbesar (Zoom In)"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="h-4 w-[1px] bg-slate-300 mx-1" />

          {/* Fit to Page */}
          <button
            onClick={handleFitToPage}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-slate-700 hover:bg-white hover:text-red-700 transition"
            title="Sesuaikan Ukuran dengan Layar (Fit to Page)"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Fit</span>
          </button>

          {/* Rotate Page */}
          <button
            onClick={handleRotatePage}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-slate-700 hover:bg-white hover:text-red-700 transition"
            title="Putar Halaman 90° Searah Jarum Jam"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Rotate</span>
          </button>
        </div>

        {/* Aksi Undo, Redo, Reset All & Export */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center bg-slate-50 border border-slate-200 p-0.5 rounded-lg mr-1">
            <button
              onClick={handleUndo}
              disabled={pastHistory.length === 0}
              className="p-1.5 rounded text-slate-700 hover:bg-white hover:text-red-700 disabled:opacity-35 transition"
              title="Undo (Batalkan perubahan terakhir)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleRedo}
              disabled={futureHistory.length === 0}
              className="p-1.5 rounded text-slate-700 hover:bg-white hover:text-red-700 disabled:opacity-35 transition"
              title="Redo (Kembalikan perubahan yang dibatalkan)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={handleResetAll}
            disabled={editedCount === 0 && Object.keys(pageRotations).length === 0}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:text-red-700 hover:bg-red-50 disabled:opacity-40 rounded-lg transition"
            title="Reset seluruh perubahan ke dokumen asli"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            onClick={handleSavePdf}
            disabled={isExporting}
            className="flex items-center gap-2 px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs sm:text-sm font-semibold rounded-lg shadow-sm disabled:opacity-50 transition cursor-pointer"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save PDF
          </button>
        </div>
      </header>

      {/* Text Formatting Toolbar */}
      <div
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-center gap-3 z-20 min-h-[46px]"
      >
        {activeItem && activeStyle ? (
          <>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-red-50 text-red-800 border border-red-200">
              {hasTextSelection ? 'Target: Teks Diblok' : 'Target: Seluruh Baris'}
            </span>

            {/* Pilihan Keluarga Font */}
            <div className="flex items-center gap-1.5">
              <Type className="w-4 h-4 text-slate-500" />
              <select
                value={activeStyle.fontFamily}
                onChange={(e) =>
                  handleApplyStyleToSelection({
                    fontFamily: e.target.value as DetectedFontFamily,
                  })
                }
                className="text-xs font-medium text-slate-800 bg-slate-50 border border-slate-300 rounded-md px-2 py-1 focus:outline-none focus:border-red-700"
              >
                <option value="serif">Serif (Times New Roman)</option>
                <option value="sans">Sans-Serif (Arial / Helvetica)</option>
                <option value="mono">Monospace (Courier)</option>
              </select>
            </div>

            <div className="h-4 w-[1px] bg-slate-300" />

            {/* Kontrol Ukuran Font */}
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-300 rounded-md px-1 py-0.5">
              <button
                type="button"
                onClick={() =>
                  handleApplyStyleToSelection((seg) => ({
                    fontSize: Math.max(6, Number((seg.fontSize - 0.5).toFixed(1))),
                  }))
                }
                className="p-1 hover:bg-white hover:text-red-700 rounded transition"
                title="Perkecil Ukuran Font"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-semibold text-slate-700 px-1.5 min-w-[36px] text-center">
                {Math.round(activeStyle.fontSize)} pt
              </span>
              <button
                type="button"
                onClick={() =>
                  handleApplyStyleToSelection((seg) => ({
                    fontSize: Math.min(72, Number((seg.fontSize + 0.5).toFixed(1))),
                  }))
                }
                className="p-1 hover:bg-white hover:text-red-700 rounded transition"
                title="Perbesar Ukuran Font"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="h-4 w-[1px] bg-slate-300" />

            {/* Tombol Bold & Italic */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  handleApplyStyleToSelection({ isBold: !activeStyle.isBold })
                }
                className={`p-1.5 rounded-md border transition ${
                  activeStyle.isBold
                    ? 'bg-red-700 text-white border-red-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-red-50'
                }`}
                title="Tebal (Bold) pada teks yang diblok"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() =>
                  handleApplyStyleToSelection({ isItalic: !activeStyle.isItalic })
                }
                className={`p-1.5 rounded-md border transition ${
                  activeStyle.isItalic
                    ? 'bg-red-700 text-white border-red-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-red-50'
                }`}
                title="Miring (Italic) pada teks yang diblok"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="h-4 w-[1px] bg-slate-300" />

            {/* Pilihan Warna Teks */}
            <div className="flex items-center gap-1.5">
              {TEXT_COLORS.map((color) => {
                const isColorSelected =
                  Math.abs(activeStyle.textColor.r - color.value.r) < 0.05 &&
                  Math.abs(activeStyle.textColor.g - color.value.g) < 0.05 &&
                  Math.abs(activeStyle.textColor.b - color.value.b) < 0.05;

                return (
                  <button
                    key={color.label}
                    type="button"
                    onClick={() =>
                      handleApplyStyleToSelection({ textColor: color.value })
                    }
                    style={{ backgroundColor: color.hex }}
                    className={`w-5 h-5 rounded-full border transition-transform ${
                      isColorSelected
                        ? 'ring-2 ring-offset-1 ring-red-700 scale-110 border-white'
                        : 'border-slate-300 hover:scale-105'
                    }`}
                    title={`Warna: ${color.label}`}
                  />
                );
              })}
            </div>
          </>
        ) : (
          <span className="text-xs text-red-900">
            Klik teks untuk mengedit, lalu <strong>blok kata tertentu</strong> untuk mengatur{' '}
            <strong>Bold, Italic, Font, & Ukuran</strong> secara terpisah.
          </span>
        )}
      </div>

      {/* Workspace Canvas Area */}
      <main
        ref={mainContainerRef}
        className="flex-1 overflow-auto p-8 flex justify-center items-start"
        onClick={() => setActiveItemId(null)}
      >
        <div className="relative shadow-xl bg-white inline-block">
          {isRendering && (
            <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-30">
              <Loader2 className="w-8 h-8 text-red-700 animate-spin" />
            </div>
          )}

          {/* Layer 1: Canvas PDF.js */}
          <canvas ref={canvasRef} className="block" />

          {/* Layer 2: Overlay Kotak Teks Interaktif */}
          <div className="absolute inset-0">
            {currentOverlays.map((item) => {
              const isSelected = activeItemId === item.id;
              const bgRgb = `rgb(${Math.round(item.backgroundColor.r * 255)}, ${Math.round(
                item.backgroundColor.g * 255
              )}, ${Math.round(item.backgroundColor.b * 255)})`;

              const renderSegments = () =>
                item.segments.map((seg, idx) => {
                  const textRgb = `rgb(${Math.round(
                    seg.textColor.r * 255
                  )}, ${Math.round(seg.textColor.g * 255)}, ${Math.round(
                    seg.textColor.b * 255
                  )})`;
                  return (
                    <span
                      key={`${idx}-${seg.isBold}-${seg.isItalic}-${seg.fontFamily}-${seg.fontSize}`}
                      style={{
                        fontFamily: getCssFontFamily(seg.fontFamily),
                        fontWeight: seg.isBold ? 'bold' : 'normal',
                        fontStyle: seg.isItalic ? 'italic' : 'normal',
                        fontSize: `${seg.fontSize * scale}px`,
                        color: textRgb,
                        lineHeight: 1,
                      }}
                    >
                      {seg.text}
                    </span>
                  );
                });

              return (
                <div
                  key={item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeItemId !== item.id) {
                      setActiveItemId(item.id);
                      const fullLen = item.segments.reduce(
                        (acc, s) => acc + s.text.length,
                        0
                      );
                      pendingSelectionRef.current = { start: fullLen, end: fullLen };
                      setSelectionRange({ start: fullLen, end: fullLen });
                    }
                  }}
                  style={{
                    position: 'absolute',
                    left: `${item.screenRect.x}px`,
                    top: `${item.screenRect.y}px`,
                    minWidth: `${item.screenRect.width + 4}px`,
                    height: `${item.screenRect.height}px`,
                    backgroundColor: item.isEdited || isSelected ? bgRgb : 'transparent',
                  }}
                  className={`group cursor-text flex items-center transition-colors ${
                    isSelected
                      ? 'ring-2 ring-red-700 z-20 pr-1'
                      : item.isEdited
                      ? 'ring-1 ring-red-300 z-10'
                      : 'hover:ring-1 hover:ring-red-500 hover:bg-red-500/10'
                  }`}
                >
                  {isSelected ? (
                    <div
                      ref={editableRef}
                      contentEditable
                      suppressContentEditableWarning
                      onInput={() => handleEditableInput(item.id)}
                      onSelect={syncSelection}
                      onKeyUp={syncSelection}
                      onMouseUp={syncSelection}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') {
                          e.preventDefault();
                          setActiveItemId(null);
                        }
                      }}
                      style={{ lineHeight: 1 }}
                      className="whitespace-pre outline-none border-none caret-red-700 selection:bg-red-600/25 flex items-baseline min-w-[12px]"
                    >
                      {renderSegments()}
                    </div>
                  ) : (
                    item.isEdited && (
                      <div
                        className="whitespace-pre flex items-baseline"
                        style={{ lineHeight: 1 }}
                      >
                        {renderSegments()}
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}