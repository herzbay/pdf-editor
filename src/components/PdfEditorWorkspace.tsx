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
  Trash2,
  GripVertical,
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

const FONT_OPTIONS: { id: DetectedFontFamily; label: string; title: string }[] = [
  { id: 'serif', label: 'Serif', title: 'Times New Roman (Serif)' },
  { id: 'sans', label: 'Sans', title: 'Arial / Helvetica (Sans-Serif)' },
  { id: 'mono', label: 'Mono', title: 'Courier (Monospace)' },
];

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
      screenRect: { ...item.screenRect },
      pdfRect: { ...item.pdfRect },
      originalPdfRect: { ...item.originalPdfRect },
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
  const overlayContainerRef = useRef<HTMLDivElement | null>(null);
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
  const [isAddTextMode, setIsAddTextMode] = useState<boolean>(false);
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });

  // Dragging state untuk memindahkan posisi kotak teks (default maupun Add Text)
  const [draggingState, setDraggingState] = useState<{
    itemId: string;
    startMouseX: number;
    startMouseY: number;
    origScreenX: number;
    origScreenY: number;
  } | null>(null);

  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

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

        const page = await pdfDoc!.getPage(currentPage);
        const totalRotation = (page.rotate + currentRotation) % 360;
        const viewport = page.getViewport({ scale, rotation: totalRotation });

        if (!isCancelled) {
          setPagesOverlays((prev) => {
            const existing = prev[currentPage];
            if (!existing) {
              return { ...prev, [currentPage]: extracted };
            }

            // Pertahankan perubahan teks bawaan (isi, gaya, maupun posisi baru jika digeser)
            const merged = extracted.map((newItem) => {
              const oldItem = existing.find((o) => o.id === newItem.id);
              if (oldItem && oldItem.isEdited) {
                const bottomLeft = viewport.convertToViewportPoint(
                  oldItem.pdfRect.x,
                  oldItem.pdfRect.y - oldItem.pdfRect.height * 0.22
                );
                const topRight = viewport.convertToViewportPoint(
                  oldItem.pdfRect.x + oldItem.pdfRect.width,
                  oldItem.pdfRect.y + oldItem.pdfRect.height * 0.95
                );
                return {
                  ...newItem,
                  segments: oldItem.segments,
                  pdfRect: oldItem.pdfRect,
                  screenRect: {
                    x: Math.min(bottomLeft[0], topRight[0]),
                    y: Math.min(bottomLeft[1], topRight[1]),
                    width: Math.max(Math.abs(topRight[0] - bottomLeft[0]), 10),
                    height: Math.max(Math.abs(topRight[1] - bottomLeft[1]), 10),
                  },
                  isEdited: true,
                };
              }
              return newItem;
            });

            // Pertahankan kotak Add Text milik user
            const addedItems = existing
              .filter((o) => o.isAdded)
              .map((added) => {
                const bottomLeft = viewport.convertToViewportPoint(
                  added.pdfRect.x,
                  added.pdfRect.y - added.pdfRect.height * 0.22
                );
                const topRight = viewport.convertToViewportPoint(
                  added.pdfRect.x + added.pdfRect.width,
                  added.pdfRect.y + added.pdfRect.height * 0.95
                );
                return {
                  ...added,
                  screenRect: {
                    x: Math.min(bottomLeft[0], topRight[0]),
                    y: Math.min(bottomLeft[1], topRight[1]),
                    width: Math.max(Math.abs(topRight[0] - bottomLeft[0]), 24),
                    height: Math.max(Math.abs(topRight[1] - bottomLeft[1]), 14),
                  },
                };
              });

            return { ...prev, [currentPage]: [...merged, ...addedItems] };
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

  const pushHistory = useCallback(() => {
    setPastHistory((prev) => [
      ...prev.slice(-29),
      {
        pagesOverlays: cloneOverlaysMap(pagesOverlays),
        pageRotations: { ...pageRotations },
      },
    ]);
    setFutureHistory([]);
  }, [pagesOverlays, pageRotations]);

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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isAddTextMode) {
        setIsAddTextMode(false);
        return;
      }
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
  }, [activeItemId, isAddTextMode, handleUndo, handleRedo]);

  // Handler mouse move & mouse up untuk menggeser (drag) teks bawaan maupun Add Text
  useEffect(() => {
    if (!draggingState || !pdfDoc) return;

    const handleMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - draggingState.startMouseX;
      const dy = e.clientY - draggingState.startMouseY;
      const newScreenX = Math.max(0, draggingState.origScreenX + dx);
      const newScreenY = Math.max(0, draggingState.origScreenY + dy);

      setPagesOverlays((prev) => ({
        ...prev,
        [currentPage]: prev[currentPage].map((item) =>
          item.id === draggingState.itemId
            ? {
                ...item,
                isEdited: true,
                screenRect: {
                  ...item.screenRect,
                  x: newScreenX,
                  y: newScreenY,
                },
              }
            : item
        ),
      }));
    };

    const handleMouseUp = async (e: MouseEvent) => {
      const dx = e.clientX - draggingState.startMouseX;
      const dy = e.clientY - draggingState.startMouseY;
      const finalScreenX = Math.max(0, draggingState.origScreenX + dx);
      const finalScreenY = Math.max(0, draggingState.origScreenY + dy);

      const page = await pdfDoc.getPage(currentPage);
      const totalRotation = (page.rotate + currentRotation) % 360;
      const viewport = page.getViewport({ scale, rotation: totalRotation });

      setPagesOverlays((prev) => ({
        ...prev,
        [currentPage]: prev[currentPage].map((item) => {
          if (item.id !== draggingState.itemId) return item;
          const baselineScreenY = finalScreenY + item.screenRect.height * 0.8;
          const [pdfX, pdfY] = viewport.convertToPdfPoint(
            finalScreenX,
            baselineScreenY
          );
          return {
            ...item,
            isEdited: true,
            pdfRect: {
              ...item.pdfRect,
              x: pdfX,
              y: pdfY,
            },
          };
        }),
      }));

      setDraggingState(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingState, pdfDoc, currentPage, scale, currentRotation]);

  // Tambah kotak teks baru di posisi klik mana pun
  const handleAddTextAtPosition = async (
    clientX: number,
    clientY: number,
    customBaselineScreenY?: number
  ) => {
    if (!pdfDoc || !overlayContainerRef.current) return;

    const rect = overlayContainerRef.current.getBoundingClientRect();
    const clickX = Math.max(0, clientX - rect.left);
    const clickY = Math.max(0, clientY - rect.top);

    const page = await pdfDoc.getPage(currentPage);
    const totalRotation = (page.rotate + currentRotation) % 360;
    const viewport = page.getViewport({ scale, rotation: totalRotation });

    const existingItems = pagesOverlays[currentPage] || [];
    const nearbySameLineItem = existingItems.find(
      (item) =>
        clickY >= item.screenRect.y - 4 &&
        clickY <= item.screenRect.y + item.screenRect.height + 4
    );

    const defaultFontSize = nearbySameLineItem ? nearbySameLineItem.fontSize : 12;
    const defaultFontFamily: DetectedFontFamily = nearbySameLineItem
      ? nearbySameLineItem.fontFamily
      : 'serif';

    const screenHeight = defaultFontSize * scale * 1.17;
    const screenY =
      customBaselineScreenY !== undefined
        ? customBaselineScreenY
        : nearbySameLineItem
        ? nearbySameLineItem.screenRect.y
        : Math.max(0, clickY - screenHeight * 0.5);

    const baselineScreenY = screenY + screenHeight * 0.8;
    const [pdfX, pdfY] = viewport.convertToPdfPoint(clickX, baselineScreenY);

    pushHistory();

    const newId = `added-${currentPage}-${Date.now()}`;
    const initialText = 'Teks baru';
    const defaultColor = { r: 0, g: 0, b: 0 };

    const newItem: TextItemOverlay = {
      id: newId,
      pageIndex: currentPage - 1,
      originalText: '',
      segments: [
        {
          text: initialText,
          fontFamily: defaultFontFamily,
          fontSize: defaultFontSize,
          isBold: false,
          isItalic: false,
          textColor: defaultColor,
        },
      ],
      screenRect: {
        x: clickX,
        y: screenY,
        width: 80,
        height: screenHeight,
      },
      pdfRect: {
        x: pdfX,
        y: pdfY,
        width: 60,
        height: defaultFontSize,
      },
      originalPdfRect: {
        x: pdfX,
        y: pdfY,
        width: 60,
        height: defaultFontSize,
      },
      fontSize: defaultFontSize,
      fontFamily: defaultFontFamily,
      isBold: false,
      isItalic: false,
      backgroundColor: { r: 1, g: 1, b: 1 },
      textColor: defaultColor,
      isEdited: true,
      isAdded: true,
    };

    setPagesOverlays((prev) => ({
      ...prev,
      [currentPage]: [...(prev[currentPage] || []), newItem],
    }));

    setIsAddTextMode(false);
    setActiveItemId(newId);
    pendingSelectionRef.current = { start: 0, end: initialText.length };
    setSelectionRange({ start: 0, end: initialText.length });
  };

  // Hapus item (untuk Add Text dihapus dari daftar; untuk teks bawaan dikosongkan agar ditutup whiteout)
  const handleDeleteItem = (targetItem: TextItemOverlay) => {
    pushHistory();
    if (targetItem.isAdded) {
      setPagesOverlays((prev) => ({
        ...prev,
        [currentPage]: (prev[currentPage] || []).filter(
          (item) => item.id !== targetItem.id
        ),
      }));
    } else {
      setPagesOverlays((prev) => ({
        ...prev,
        [currentPage]: (prev[currentPage] || []).map((item) =>
          item.id === targetItem.id
            ? {
                ...item,
                segments: [{ ...item.segments[0], text: '' }],
                isEdited: true,
              }
            : item
        ),
      }));
    }
    if (activeItemId === targetItem.id) {
      setActiveItemId(null);
    }
  };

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

  const handleRotatePage = () => {
    pushHistory();
    setActiveItemId(null);
    setPageRotations((prev) => ({
      ...prev,
      [currentPage]: ((prev[currentPage] || 0) + 90) % 360,
    }));
  };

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

        {/* Kontrol Navigasi Halaman, Zoom, Fit & Rotate */}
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

          <button
            onClick={handleFitToPage}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-slate-700 hover:bg-white hover:text-red-700 transition"
            title="Sesuaikan Ukuran dengan Layar (Fit to Page)"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Fit</span>
          </button>

          <button
            onClick={handleRotatePage}
            className="flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-slate-700 hover:bg-white hover:text-red-700 transition"
            title="Putar Halaman 90° Searah Jarum Jam"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Rotate</span>
          </button>
        </div>

        {/* Aksi Undo, Redo, Reset All & Save PDF */}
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

      {/* Text Formatting & Add Text Toolbar */}
      <div
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-center gap-3 z-20 min-h-[46px]"
      >
        <button
          type="button"
          onClick={() => {
            setIsAddTextMode((prev) => !prev);
            setActiveItemId(null);
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
            isAddTextMode
              ? 'bg-red-700 text-white border-red-700 shadow-xs'
              : 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100'
          }`}
          title="Klik lalu klik di mana saja pada dokumen untuk menambah teks baru"
        >
          <Type className="w-3.5 h-3.5" />
          {isAddTextMode ? 'Klik Area PDF...' : '+ Add Text'}
        </button>

        <div className="h-5 w-[1px] bg-slate-300" />

        {activeItem && activeStyle ? (
          <>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
              {hasTextSelection ? 'Target: Teks Diblok' : 'Target: Seluruh Baris'}
            </span>

            {/* Pilihan Jenis Font */}
            <div
              className="flex items-center bg-slate-100 border border-slate-300 rounded-md p-0.5"
              role="group"
              aria-label="Pilihan Jenis Font"
            >
              {FONT_OPTIONS.map((fontOpt) => {
                const isFontActive = activeStyle.fontFamily === fontOpt.id;
                return (
                  <button
                    key={fontOpt.id}
                    type="button"
                    onClick={() =>
                      handleApplyStyleToSelection({ fontFamily: fontOpt.id })
                    }
                    style={{ fontFamily: getCssFontFamily(fontOpt.id) }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded transition cursor-pointer ${
                      isFontActive
                        ? 'bg-red-700 text-white shadow-2xs'
                        : 'text-slate-700 hover:bg-white hover:text-red-700'
                    }`}
                    title={fontOpt.title}
                  >
                    {fontOpt.label}
                  </button>
                );
              })}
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
                className="p-1 hover:bg-white hover:text-red-700 rounded transition cursor-pointer"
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
                className="p-1 hover:bg-white hover:text-red-700 rounded transition cursor-pointer"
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
                className={`p-1.5 rounded-md border transition cursor-pointer ${
                  activeStyle.isBold
                    ? 'bg-red-700 text-white border-red-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-red-50'
                }`}
                title="Tebal (Bold)"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() =>
                  handleApplyStyleToSelection({ isItalic: !activeStyle.isItalic })
                }
                className={`p-1.5 rounded-md border transition cursor-pointer ${
                  activeStyle.isItalic
                    ? 'bg-red-700 text-white border-red-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-red-50'
                }`}
                title="Miring (Italic)"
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
                    className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                      isColorSelected
                        ? 'ring-2 ring-offset-1 ring-red-700 scale-110 border-white'
                        : 'border-slate-300 hover:scale-105'
                    }`}
                    title={`Warna: ${color.label}`}
                  />
                );
              })}
            </div>

            {/* Tombol Hapus tersedia untuk SEMUA teks (Teks Bawaan maupun Add Text) */}
            <div className="h-4 w-[1px] bg-slate-300" />
            <button
              type="button"
              onClick={() => handleDeleteItem(activeItem)}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-md transition cursor-pointer"
              title="Hapus teks ini dari dokumen"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          </>
        ) : isAddTextMode ? (
          <span className="text-xs font-medium text-red-800">
            Klik di area mana pun pada halaman PDF (termasuk di samping teks yang sudah ada) untuk menyisipkan teks baru. Tekan <strong>Esc</strong> untuk batal.
          </span>
        ) : (
          <span className="text-xs text-red-900">
            Klik teks untuk mengedit, menggeser, atau menghapusnya, atau klik <strong>+ Add Text</strong> untuk menambah teks baru.
          </span>
        )}
      </div>

      {/* Workspace Canvas Area */}
      <main
        ref={mainContainerRef}
        className="flex-1 overflow-auto p-8 flex justify-center items-start"
        onClick={() => {
          setActiveItemId(null);
          setIsAddTextMode(false);
        }}
      >
        <div
          ref={overlayContainerRef}
          onClick={(e) => {
            if (isAddTextMode) {
              e.stopPropagation();
              handleAddTextAtPosition(e.clientX, e.clientY);
            }
          }}
          className={`relative shadow-xl bg-white inline-block ${
            isAddTextMode ? 'cursor-crosshair ring-2 ring-red-400' : ''
          }`}
        >
          {isRendering && (
            <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-30">
              <Loader2 className="w-8 h-8 text-red-700 animate-spin" />
            </div>
          )}

          {/* Layer 1: Canvas PDF.js */}
          <canvas ref={canvasRef} className="block" />

          {/* Layer 2: Overlay Kotak Teks Interaktif */}
          <div className="absolute inset-0">
            {/* Layer 2A: Whiteout penutup di posisi ASLI untuk teks bawaan yang sudah digeser/dihapus */}
            {currentOverlays.map((item) => {
              if (item.isAdded || !item.isEdited) return null;
              const isMoved =
                Math.abs(item.pdfRect.x - item.originalPdfRect.x) > 0.5 ||
                Math.abs(item.pdfRect.y - item.originalPdfRect.y) > 0.5;
              const isDeleted = item.segments.every((s) => s.text.trim() === '');

              if (!isMoved && !isDeleted) return null;

              const bgRgb = `rgb(${Math.round(item.backgroundColor.r * 255)}, ${Math.round(
                item.backgroundColor.g * 255
              )}, ${Math.round(item.backgroundColor.b * 255)})`;

              // Hitung posisi layar kotak penutup asal berdasarkan selisih pergeseran
              const dxScreen = (item.pdfRect.x - item.originalPdfRect.x) * scale;
              const dyScreen = -(item.pdfRect.y - item.originalPdfRect.y) * scale;

              return (
                <div
                  key={`whiteout-${item.id}`}
                  style={{
                    position: 'absolute',
                    left: `${item.screenRect.x - dxScreen}px`,
                    top: `${item.screenRect.y - dyScreen}px`,
                    width: `${item.screenRect.width + 4}px`,
                    height: `${item.screenRect.height}px`,
                    backgroundColor: bgRgb,
                  }}
                  className="pointer-events-none"
                />
              );
            })}

            {/* Layer 2B: Kotak Teks Aktif (Bawaan & Add Text) */}
            {currentOverlays.map((item) => {
              const isSelected = activeItemId === item.id;
              const isDeleted =
                !item.isAdded &&
                item.isEdited &&
                item.segments.every((s) => s.text === '');

              // Jika teks bawaan sudah dihapus dan tidak sedang dipilih, sembunyikan kotaknya
              if (isDeleted && !isSelected) return null;

              const bgRgb = `rgb(${Math.round(item.backgroundColor.r * 255)}, ${Math.round(
                item.backgroundColor.g * 255
              )}, ${Math.round(item.backgroundColor.b * 255)})`;

              const isMoved =
                !item.isAdded &&
                (Math.abs(item.pdfRect.x - item.originalPdfRect.x) > 0.5 ||
                  Math.abs(item.pdfRect.y - item.originalPdfRect.y) > 0.5);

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
                    if (isAddTextMode) {
                      handleAddTextAtPosition(e.clientX, e.clientY, item.screenRect.y);
                      return;
                    }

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
                    backgroundColor:
                      item.isAdded || isMoved
                        ? 'transparent'
                        : item.isEdited || isSelected
                        ? bgRgb
                        : 'transparent',
                  }}
                  className={`group flex items-center transition-colors ${
                    isAddTextMode ? 'cursor-crosshair' : 'cursor-text'
                  } ${
                    isSelected
                      ? 'ring-2 ring-red-700 z-20 pr-1 bg-white/90'
                      : item.isEdited
                      ? 'ring-1 ring-red-300 z-10'
                      : 'hover:ring-1 hover:ring-red-500 hover:bg-red-500/10'
                  }`}
                >
                  {/* 1. Konten Teks (Selalu rata kiri di koordinat X eksak) */}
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
                      className="whitespace-pre outline-none border-none caret-red-700 selection:bg-red-600/25 flex items-baseline min-w-[16px]"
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

                  {/* 2. Handle geser posisi (drag) di SEBELAH KANAN untuk SEMUA teks */}
                  {isSelected && (
                    <span
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        pushHistory();
                        setDraggingState({
                          itemId: item.id,
                          startMouseX: e.clientX,
                          startMouseY: e.clientY,
                          origScreenX: item.screenRect.x,
                          origScreenY: item.screenRect.y,
                        });
                      }}
                      className="cursor-move text-red-700 hover:bg-red-100 rounded p-0.5 ml-1.5 shrink-0"
                      title="Seret untuk menggeser posisi teks"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </span>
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