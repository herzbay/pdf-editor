'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, PageViewport } from 'pdfjs-dist';
import {
  Save,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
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
  PenTool,
  Highlighter,
  Eraser,
  ImagePlus,
  Crop,
  Check,
  X,
  Signature,
  Shapes,
  Square,
  Circle,
  ArrowUpRight,
  CheckSquare,
  XSquare,
  RectangleHorizontal,
  Stamp,
} from 'lucide-react';
import {
  DetectedFontFamily,
  DrawStroke,
  DrawToolType,
  ImageOverlay,
  PdfExportQuality,
  RgbColor,
  ShapeOverlay,
  ShapeType,
  StampConfigPayload,
  StampOverlay,
  TextItemOverlay,
  TextSegment,
} from '@/types/pdf';
import { loadPdfDocument, renderPageAndExtractText } from '@/lib/pdfParser';
import { exportEditedPdf, PageExportBundle } from '@/lib/pdfExporter';
import {
  applyStyleToRange,
  getStyleAtSelection,
  updateSegmentsText,
} from '@/lib/segmentUtils';
import {
  CropRatioBox,
  cropPngDataUrl,
  normalizeImageFileToPng,
} from '@/lib/imageUtils';
import SignatureModal from '@/components/SignatureModal';
import StampModal from '@/components/StampModal';

interface PdfEditorWorkspaceProps {
  file: File;
  onResetFile: () => void;
  onSaveComplete: (downloadUrl: string, editedCount: number) => void;
}

interface EditorSnapshot {
  pageRotations: Record<number, number>;
  pagesOverlays: Record<number, TextItemOverlay[]>;
  pageDrawings: Record<number, DrawStroke[]>;
  pageImages: Record<number, ImageOverlay[]>;
  pageShapes: Record<number, ShapeOverlay[]>;
  pageStamps: Record<number, StampOverlay[]>;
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

const PEN_COLORS: { label: string; value: RgbColor; hex: string }[] = [
  { label: 'Merah Revisi', value: { r: 0.72, g: 0.11, b: 0.11 }, hex: '#B91C1C' },
  { label: 'Hitam', value: { r: 0, g: 0, b: 0 }, hex: '#000000' },
  { label: 'Biru', value: { r: 0.09, g: 0.35, b: 0.78 }, hex: '#1759C7' },
  { label: 'Hijau', value: { r: 0.08, g: 0.5, b: 0.24 }, hex: '#15803D' },
];

const HIGHLIGHT_COLORS: { label: string; value: RgbColor; hex: string }[] = [
  { label: 'Stabilo Kuning', value: { r: 0.99, g: 0.88, b: 0.1 }, hex: '#FDE047' },
  { label: 'Stabilo Hijau', value: { r: 0.52, g: 0.94, b: 0.56 }, hex: '#86EFAC' },
  { label: 'Stabilo Pink', value: { r: 0.98, g: 0.65, b: 0.82 }, hex: '#F9A8D4' },
  { label: 'Stabilo Biru Muda', value: { r: 0.49, g: 0.83, b: 0.99 }, hex: '#7DD3FC' },
];

const PEN_SIZES: { label: string; width: number; dotPx: number }[] = [
  { label: 'Tipis (1.5pt)', width: 1.5, dotPx: 4 },
  { label: 'Sedang (3pt)', width: 3, dotPx: 7 },
  { label: 'Tebal (5pt)', width: 5, dotPx: 10 },
  { label: 'Ekstra (8pt)', width: 8, dotPx: 13 },
];

const HIGHLIGHT_SIZES: { label: string; width: number; dotPx: number }[] = [
  { label: 'Kecil (10pt)', width: 10, dotPx: 8 },
  { label: 'Standar Teks (14pt)', width: 14, dotPx: 11 },
  { label: 'Besar (20pt)', width: 20, dotPx: 14 },
  { label: 'Blok Paragraf (28pt)', width: 28, dotPx: 17 },
];

const SHAPE_TOOLS: {
  id: ShapeType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'rect', label: 'Kotak', icon: Square },
  { id: 'circle', label: 'Lingkaran', icon: Circle },
  { id: 'line', label: 'Garis', icon: Minus },
  { id: 'arrow', label: 'Panah', icon: ArrowUpRight },
  { id: 'check', label: 'Centang', icon: CheckSquare },
  { id: 'cross', label: 'Silang', icon: XSquare },
  { id: 'whiteout', label: 'Whiteout', icon: RectangleHorizontal },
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
  for (const [pageIdx, items] of Object.entries(map)) {
    cloned[Number(pageIdx)] = items.map((item) => ({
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

function cloneDrawingsMap(
  map: Record<number, DrawStroke[]>
): Record<number, DrawStroke[]> {
  const cloned: Record<number, DrawStroke[]> = {};
  for (const [pageIdx, strokes] of Object.entries(map)) {
    cloned[Number(pageIdx)] = strokes.map((s) => ({
      ...s,
      color: { ...s.color },
      points: s.points.map((p) => ({ ...p })),
    }));
  }
  return cloned;
}

function cloneImagesMap(
  map: Record<number, ImageOverlay[]>
): Record<number, ImageOverlay[]> {
  const cloned: Record<number, ImageOverlay[]> = {};
  for (const [pageIdx, imgs] of Object.entries(map)) {
    cloned[Number(pageIdx)] = imgs.map((img) => ({
      ...img,
      screenRect: { ...img.screenRect },
      pdfRect: { ...img.pdfRect },
    }));
  }
  return cloned;
}

function cloneShapesMap(
  map: Record<number, ShapeOverlay[]>
): Record<number, ShapeOverlay[]> {
  const cloned: Record<number, ShapeOverlay[]> = {};
  for (const [pageIdx, shapes] of Object.entries(map)) {
    cloned[Number(pageIdx)] = shapes.map((sh) => ({
      ...sh,
      startPdf: { ...sh.startPdf },
      endPdf: { ...sh.endPdf },
      color: { ...sh.color },
    }));
  }
  return cloned;
}

function cloneStampsMap(
  map: Record<number, StampOverlay[]>
): Record<number, StampOverlay[]> {
  const cloned: Record<number, StampOverlay[]> = {};
  for (const [pageIdx, stamps] of Object.entries(map)) {
    cloned[Number(pageIdx)] = stamps.map((st) => ({
      ...st,
      centerPdf: { ...st.centerPdf },
      color: { ...st.color },
    }));
  }
  return cloned;
}

function getTouchDistance(t1: React.Touch, t2: React.Touch): number {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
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
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [activeViewport, setActiveViewport] = useState<PageViewport | null>(null);
  const [originalBuffer, setOriginalBuffer] = useState<ArrayBuffer | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>('1');

  // Default zoom: 50% (0.5) pada mobile (< 768px), 100% (1.0) pada desktop
  const [scale, setScale] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 0.5;
    }
    return 1.0;
  });

  // State Pinch-to-Zoom 2 jari di layar sentuh
  const pinchStateRef = useRef<{
    initialDistance: number;
    initialScale: number;
    latestScale: number;
  } | null>(null);
  const [pinchPreviewRatio, setPinchPreviewRatio] = useState<number>(1);

  const [pageRotations, setPageRotations] = useState<Record<number, number>>({});
  const [pagesOverlays, setPagesOverlays] = useState<Record<number, TextItemOverlay[]>>({});
  const [pageDrawings, setPageDrawings] = useState<Record<number, DrawStroke[]>>({});
  const [pageImages, setPageImages] = useState<Record<number, ImageOverlay[]>>({});
  const [pageShapes, setPageShapes] = useState<Record<number, ShapeOverlay[]>>({});
  const [pageStamps, setPageStamps] = useState<Record<number, StampOverlay[]>>({});

  // Undo & Redo History Stacks
  const [pastHistory, setPastHistory] = useState<EditorSnapshot[]>([]);
  const [futureHistory, setFutureHistory] = useState<EditorSnapshot[]>([]);

  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [activeImageId, setActiveImageId] = useState<string | null>(null);
  const [activeShapeId, setActiveShapeId] = useState<string | null>(null);
  const [activeStampId, setActiveStampId] = useState<string | null>(null);
  const [isAddTextMode, setIsAddTextMode] = useState<boolean>(false);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState<boolean>(false);
  const [isStampModalOpen, setIsStampModalOpen] = useState<boolean>(false);

  // State Mode Draw (Pen vs Highlight Stabilo)
  const [isDrawMode, setIsDrawMode] = useState<boolean>(false);
  const [drawTool, setDrawTool] = useState<DrawToolType>('pen');
  const [penColor, setPenColor] = useState<{ value: RgbColor; hex: string }>({
    value: PEN_COLORS[0].value,
    hex: PEN_COLORS[0].hex,
  });
  const [highlightColor, setHighlightColor] = useState<{ value: RgbColor; hex: string }>({
    value: HIGHLIGHT_COLORS[0].value,
    hex: HIGHLIGHT_COLORS[0].hex,
  });
  const [penThickness, setPenThickness] = useState<number>(3);
  const [highlightThickness, setHighlightThickness] = useState<number>(14);
  const [currentStroke, setCurrentStroke] = useState<DrawStroke | null>(null);

  // State Mode Shapes & Whiteout
  const [isShapeMode, setIsShapeMode] = useState<boolean>(false);
  const [selectedShapeTool, setSelectedShapeTool] = useState<ShapeType>('rect');
  const [shapeColor, setShapeColor] = useState<{ value: RgbColor; hex: string }>({
    value: PEN_COLORS[0].value,
    hex: PEN_COLORS[0].hex,
  });
  const [shapeStrokeWidth, setShapeStrokeWidth] = useState<number>(2.5);
  const [draftShape, setDraftShape] = useState<ShapeOverlay | null>(null);
  const [shapeDragState, setShapeDragState] = useState<{
    shapeId: string;
    startPdfMouse: { x: number; y: number };
    origStartPdf: { x: number; y: number };
    origEndPdf: { x: number; y: number };
  } | null>(null);

  // State Drag Watermark / Stempel
  const [stampDragState, setStampDragState] = useState<{
    stampId: string;
    startPdfMouse: { x: number; y: number };
    origCenterPdf: { x: number; y: number };
  } | null>(null);

  // State Drag & Resize Gambar / Tanda Tangan
  const [imageTransformState, setImageTransformState] = useState<{
    imageId: string;
    mode: 'drag' | 'resize';
    startX: number;
    startY: number;
    origScreenX: number;
    origScreenY: number;
    origScreenW: number;
    origScreenH: number;
  } | null>(null);

  // State Modal Crop Gambar
  const [croppingImage, setCroppingImage] = useState<ImageOverlay | null>(null);
  const [cropBox, setCropBox] = useState<CropRatioBox>({
    x: 0.05,
    y: 0.05,
    width: 0.9,
    height: 0.9,
  });

  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });

  const [draggingState, setDraggingState] = useState<{
    itemId: string;
    startMouseX: number;
    startMouseY: number;
    origScreenX: number;
    origScreenY: number;
  } | null>(null);

  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isSaveMenuOpen, setIsSaveMenuOpen] = useState<boolean>(false);
  const desktopSaveMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileSaveMenuRef = useRef<HTMLDivElement | null>(null);
  const renderChainRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  useEffect(() => {
    if (!isSaveMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideDesktop = desktopSaveMenuRef.current?.contains(target);
      const insideMobile = mobileSaveMenuRef.current?.contains(target);
      if (!insideDesktop && !insideMobile) {
        setIsSaveMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isSaveMenuOpen]);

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
        setCurrentPage(1);
        setScale(
          typeof window !== 'undefined' && window.innerWidth < 768 ? 0.5 : 1.0
        );
        setPastHistory([]);
        setFutureHistory([]);
        setPageRotations({});
        setPagesOverlays({});
        setPageDrawings({});
        setPageImages({});
        setPageShapes({});
        setPageStamps({});
      }
    }
    initPdf();
    return () => {
      isMounted = false;
    };
  }, [file]);

  const numPages = pdfDoc?.numPages || 0;
  const pageIndex = currentPage - 1;
  const currentRotation = pageRotations[pageIndex] || 0;

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;

    let isCancelled = false;

    const runRender = async () => {
      if (isCancelled || !canvasRef.current) return;
      setIsRendering(true);
      try {
        const extracted = await renderPageAndExtractText(
          pdfDoc,
          currentPage,
          canvasRef.current,
          scale,
          currentRotation
        );

        if (isCancelled) return;

        const page = await pdfDoc.getPage(currentPage);
        const totalRotation = (page.rotate + currentRotation) % 360;
        const viewport = page.getViewport({ scale, rotation: totalRotation });

        if (!isCancelled) {
          setActiveViewport(viewport);

          setPageImages((prev) => {
            const imgs = prev[pageIndex];
            if (!imgs || imgs.length === 0) return prev;
            const updatedImgs = imgs.map((img) => {
              const bottomLeft = viewport.convertToViewportPoint(
                img.pdfRect.x,
                img.pdfRect.y
              );
              const topRight = viewport.convertToViewportPoint(
                img.pdfRect.x + img.pdfRect.width,
                img.pdfRect.y + img.pdfRect.height
              );
              return {
                ...img,
                screenRect: {
                  x: Math.min(bottomLeft[0], topRight[0]),
                  y: Math.min(bottomLeft[1], topRight[1]),
                  width: Math.max(Math.abs(topRight[0] - bottomLeft[0]), 24),
                  height: Math.max(Math.abs(topRight[1] - bottomLeft[1]), 24),
                },
              };
            });
            return { ...prev, [pageIndex]: updatedImgs };
          });

          setPagesOverlays((prev) => {
            const existing = prev[pageIndex];
            if (!existing) {
              return { ...prev, [pageIndex]: extracted };
            }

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

            return { ...prev, [pageIndex]: [...merged, ...addedItems] };
          });
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Gagal merender halaman:', err);
        }
      } finally {
        if (!isCancelled) setIsRendering(false);
      }
    };

    renderChainRef.current = renderChainRef.current
      .catch(() => {})
      .then(runRender);

    return () => {
      isCancelled = true;
    };
  }, [pdfDoc, currentPage, pageIndex, scale, currentRotation]);

  // --- GESTUR PINCH-TO-ZOOM DUA JARI (MOBILE / TOUCHSCREEN) ---
  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length === 2) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      if (dist > 0) {
        pinchStateRef.current = {
          initialDistance: dist,
          initialScale: scale,
          latestScale: scale,
        };
        setPinchPreviewRatio(1);
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length === 2 && pinchStateRef.current) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      if (dist <= 0) return;

      const rawRatio = dist / pinchStateRef.current.initialDistance;
      const nextScale = Math.min(
        3.0,
        Math.max(0.4, Number((pinchStateRef.current.initialScale * rawRatio).toFixed(2)))
      );

      pinchStateRef.current.latestScale = nextScale;
      setPinchPreviewRatio(nextScale / pinchStateRef.current.initialScale);
    }
  };

  const handleTouchEnd = () => {
    if (pinchStateRef.current) {
      const finalScale = pinchStateRef.current.latestScale;
      pinchStateRef.current = null;
      setPinchPreviewRatio(1);
      if (Math.abs(finalScale - scale) >= 0.03) {
        setScale(finalScale);
      }
    }
  };

  const pushHistory = useCallback(() => {
    setPastHistory((prev) => [
      ...prev.slice(-29),
      {
        pageRotations: { ...pageRotations },
        pagesOverlays: cloneOverlaysMap(pagesOverlays),
        pageDrawings: cloneDrawingsMap(pageDrawings),
        pageImages: cloneImagesMap(pageImages),
        pageShapes: cloneShapesMap(pageShapes),
        pageStamps: cloneStampsMap(pageStamps),
      },
    ]);
    setFutureHistory([]);
  }, [
    pageRotations,
    pagesOverlays,
    pageDrawings,
    pageImages,
    pageShapes,
    pageStamps,
  ]);

  const handleUndo = useCallback(() => {
    if (pastHistory.length === 0) return;
    const previous = pastHistory[pastHistory.length - 1];
    const currentSnapshot: EditorSnapshot = {
      pageRotations: { ...pageRotations },
      pagesOverlays: cloneOverlaysMap(pagesOverlays),
      pageDrawings: cloneDrawingsMap(pageDrawings),
      pageImages: cloneImagesMap(pageImages),
      pageShapes: cloneShapesMap(pageShapes),
      pageStamps: cloneStampsMap(pageStamps),
    };

    setPastHistory((prev) => prev.slice(0, -1));
    setFutureHistory((prev) => [currentSnapshot, ...prev]);
    setPageRotations(previous.pageRotations);
    setPagesOverlays(previous.pagesOverlays);
    setPageDrawings(previous.pageDrawings);
    setPageImages(previous.pageImages);
    setPageShapes(previous.pageShapes);
    setPageStamps(previous.pageStamps);
    setActiveItemId(null);
    setActiveImageId(null);
    setActiveShapeId(null);
    setActiveStampId(null);
  }, [
    pastHistory,
    pageRotations,
    pagesOverlays,
    pageDrawings,
    pageImages,
    pageShapes,
    pageStamps,
  ]);

  const handleRedo = useCallback(() => {
    if (futureHistory.length === 0) return;
    const next = futureHistory[0];
    const currentSnapshot: EditorSnapshot = {
      pageRotations: { ...pageRotations },
      pagesOverlays: cloneOverlaysMap(pagesOverlays),
      pageDrawings: cloneDrawingsMap(pageDrawings),
      pageImages: cloneImagesMap(pageImages),
      pageShapes: cloneShapesMap(pageShapes),
      pageStamps: cloneStampsMap(pageStamps),
    };

    setFutureHistory((prev) => prev.slice(1));
    setPastHistory((prev) => [...prev, currentSnapshot]);
    setPageRotations(next.pageRotations);
    setPagesOverlays(next.pagesOverlays);
    setPageDrawings(next.pageDrawings);
    setPageImages(next.pageImages);
    setPageShapes(next.pageShapes);
    setPageStamps(next.pageStamps);
    setActiveItemId(null);
    setActiveImageId(null);
    setActiveShapeId(null);
    setActiveStampId(null);
  }, [
    futureHistory,
    pageRotations,
    pagesOverlays,
    pageDrawings,
    pageImages,
    pageShapes,
    pageStamps,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isSignatureModalOpen) {
          setIsSignatureModalOpen(false);
          return;
        }
        if (isStampModalOpen) {
          setIsStampModalOpen(false);
          return;
        }
        if (croppingImage) {
          setCroppingImage(null);
          return;
        }
        if (isAddTextMode) setIsAddTextMode(false);
        if (isDrawMode) setIsDrawMode(false);
        if (isShapeMode) setIsShapeMode(false);
        setActiveImageId(null);
        setActiveShapeId(null);
        setActiveStampId(null);
        return;
      }
      if (
        activeItemId ||
        croppingImage ||
        isSignatureModalOpen ||
        isStampModalOpen
      )
        return;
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
  }, [
    activeItemId,
    isAddTextMode,
    isDrawMode,
    isShapeMode,
    croppingImage,
    isSignatureModalOpen,
    isStampModalOpen,
    handleUndo,
    handleRedo,
  ]);

  // --- HELPER KONVERSI KOORDINAT LAYAR KE PDF ---
  const getPdfPointFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (!overlayContainerRef.current || !activeViewport) return null;
      const rect = overlayContainerRef.current.getBoundingClientRect();
      const screenX = Math.max(0, Math.min(clientX - rect.left, rect.width));
      const screenY = Math.max(0, Math.min(clientY - rect.top, rect.height));
      const [pdfX, pdfY] = activeViewport.convertToPdfPoint(screenX, screenY);
      return { x: pdfX, y: pdfY };
    },
    [activeViewport]
  );

  // --- LOGIKA WATERMARK TEKS & STEMPEL DOKUMEN ---
  const handleApplyStampConfig = useCallback(
    async (config: StampConfigPayload) => {
      if (!pdfDoc) return;
      pushHistory();

      const targetIndices = config.applyToAllPages
        ? Array.from({ length: pdfDoc.numPages }, (_, i) => i)
        : [pageIndex];
      const newStampsMap: Record<number, StampOverlay[]> = {};
      const timestamp = Date.now();

      for (const idx of targetIndices) {
        const page = await pdfDoc.getPage(idx + 1);
        const rotOffset = pageRotations[idx] || 0;
        const totalRot = (page.rotate + rotOffset) % 360;
        const vp = page.getViewport({ scale: 1, rotation: totalRot });
        const [centerPdfX, centerPdfY] = vp.convertToPdfPoint(
          vp.width / 2,
          vp.height / 2
        );

        const newStamp: StampOverlay = {
          id: `stamp-${idx}-${timestamp}`,
          pageIndex: idx,
          text: config.text,
          subtext: config.subtext,
          centerPdf: { x: centerPdfX, y: centerPdfY },
          fontSize: config.fontSize,
          rotationDeg: config.rotationDeg,
          opacity: config.opacity,
          color: config.color,
          hasBorder: config.hasBorder,
        };

        newStampsMap[idx] = [...(pageStamps[idx] || []), newStamp];
        if (idx === pageIndex) {
          setActiveStampId(newStamp.id);
        }
      }

      setPageStamps((prev) => ({
        ...prev,
        ...newStampsMap,
      }));
      setIsAddTextMode(false);
      setIsDrawMode(false);
      setIsShapeMode(false);
      setActiveItemId(null);
      setActiveImageId(null);
      setActiveShapeId(null);
    },
    [pdfDoc, pageIndex, pageRotations, pageStamps, pushHistory]
  );

  useEffect(() => {
    if (!stampDragState) return;

    const handleWindowPointerMove = (e: PointerEvent) => {
      const currentPt = getPdfPointFromPointer(e.clientX, e.clientY);
      if (!currentPt) return;

      const deltaX = currentPt.x - stampDragState.startPdfMouse.x;
      const deltaY = currentPt.y - stampDragState.startPdfMouse.y;

      setPageStamps((prev) => ({
        ...prev,
        [pageIndex]: (prev[pageIndex] || []).map((st) =>
          st.id === stampDragState.stampId
            ? {
                ...st,
                centerPdf: {
                  x: stampDragState.origCenterPdf.x + deltaX,
                  y: stampDragState.origCenterPdf.y + deltaY,
                },
              }
            : st
        ),
      }));
    };

    const handleWindowPointerUp = () => {
      setStampDragState(null);
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
    };
  }, [stampDragState, pageIndex, getPdfPointFromPointer]);

  const handleDeleteStamp = (stampId: string, deleteAllInstances = false) => {
    pushHistory();
    if (deleteAllInstances) {
      const batchSuffix = stampId.split('-').pop();
      setPageStamps((prev) => {
        const updated: Record<number, StampOverlay[]> = {};
        for (const [idxStr, list] of Object.entries(prev)) {
          updated[Number(idxStr)] = list.filter(
            (st) => !st.id.endsWith(`-${batchSuffix}`)
          );
        }
        return updated;
      });
    } else {
      setPageStamps((prev) => ({
        ...prev,
        [pageIndex]: (prev[pageIndex] || []).filter((st) => st.id !== stampId),
      }));
    }
    setActiveStampId(null);
  };

  // --- LOGIKA SHAPES & WHITEOUT ---
  const handleShapePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isShapeMode) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = getPdfPointFromPointer(e.clientX, e.clientY);
    if (!pt) return;

    setActiveShapeId(null);
    setDraftShape({
      id: `shape-${pageIndex}-${Date.now()}`,
      pageIndex,
      type: selectedShapeTool,
      startPdf: pt,
      endPdf: pt,
      color:
        selectedShapeTool === 'whiteout'
          ? { r: 1, g: 1, b: 1 }
          : shapeColor.value,
      strokeWidth: shapeStrokeWidth,
    });
  };

  const handleShapePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isShapeMode || !draftShape) return;
    const pt = getPdfPointFromPointer(e.clientX, e.clientY);
    if (!pt) return;

    setDraftShape((prev) => (prev ? { ...prev, endPdf: pt } : null));
  };

  const handleShapePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isShapeMode || !draftShape) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const dx = Math.abs(draftShape.endPdf.x - draftShape.startPdf.x);
    const dy = Math.abs(draftShape.endPdf.y - draftShape.startPdf.y);
    let finalShape = { ...draftShape };

    if ((draftShape.type === 'check' || draftShape.type === 'cross') && dx < 4 && dy < 4) {
      finalShape = {
        ...finalShape,
        startPdf: {
          x: draftShape.startPdf.x - 9,
          y: draftShape.startPdf.y - 9,
        },
        endPdf: {
          x: draftShape.startPdf.x + 9,
          y: draftShape.startPdf.y + 9,
        },
      };
    } else if (dx < 3 && dy < 3) {
      setDraftShape(null);
      return;
    }

    pushHistory();
    setPageShapes((prev) => ({
      ...prev,
      [pageIndex]: [...(prev[pageIndex] || []), finalShape],
    }));
    setDraftShape(null);
  };

  useEffect(() => {
    if (!shapeDragState) return;

    const handleWindowPointerMove = (e: PointerEvent) => {
      const currentPt = getPdfPointFromPointer(e.clientX, e.clientY);
      if (!currentPt) return;

      const deltaX = currentPt.x - shapeDragState.startPdfMouse.x;
      const deltaY = currentPt.y - shapeDragState.startPdfMouse.y;

      setPageShapes((prev) => ({
        ...prev,
        [pageIndex]: (prev[pageIndex] || []).map((sh) =>
          sh.id === shapeDragState.shapeId
            ? {
                ...sh,
                startPdf: {
                  x: shapeDragState.origStartPdf.x + deltaX,
                  y: shapeDragState.origStartPdf.y + deltaY,
                },
                endPdf: {
                  x: shapeDragState.origEndPdf.x + deltaX,
                  y: shapeDragState.origEndPdf.y + deltaY,
                },
              }
            : sh
        ),
      }));
    };

    const handleWindowPointerUp = () => {
      setShapeDragState(null);
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
    };
  }, [shapeDragState, pageIndex, getPdfPointFromPointer]);

  const handleDeleteShape = (shapeId: string) => {
    pushHistory();
    setPageShapes((prev) => ({
      ...prev,
      [pageIndex]: (prev[pageIndex] || []).filter((sh) => sh.id !== shapeId),
    }));
    if (activeShapeId === shapeId) {
      setActiveShapeId(null);
    }
  };

  // --- HELPER MENEMPELKAN PNG (GAMBAR MAUPUN TANDA TANGAN) KE HALAMAN ---
  const placePngOverlayOnPage = useCallback(
    (dataUrl: string, naturalWidth: number, naturalHeight: number, maxPdfWidth = 170) => {
      if (!activeViewport) return;

      const ratio = naturalHeight / naturalWidth;
      const pdfWidth = Math.min(naturalWidth, maxPdfWidth);
      const pdfHeight = pdfWidth * ratio;

      const screenWidth = pdfWidth * scale;
      const screenHeight = pdfHeight * scale;
      const screenX = Math.max(24, (activeViewport.width - screenWidth) / 2);
      const screenY = Math.max(24, (activeViewport.height - screenHeight) / 3);

      const [pdfX, pdfY] = activeViewport.convertToPdfPoint(
        screenX,
        screenY + screenHeight
      );

      pushHistory();
      const newImageId = `img-${pageIndex}-${Date.now()}`;
      const newImage: ImageOverlay = {
        id: newImageId,
        pageIndex,
        dataUrl,
        originalDataUrl: dataUrl,
        screenRect: {
          x: screenX,
          y: screenY,
          width: screenWidth,
          height: screenHeight,
        },
        pdfRect: {
          x: pdfX,
          y: pdfY,
          width: pdfWidth,
          height: pdfHeight,
        },
      };

      setPageImages((prev) => ({
        ...prev,
        [pageIndex]: [...(prev[pageIndex] || []), newImage],
      }));
      setIsAddTextMode(false);
      setIsDrawMode(false);
      setIsShapeMode(false);
      setActiveItemId(null);
      setActiveShapeId(null);
      setActiveStampId(null);
      setActiveImageId(newImageId);
    },
    [activeViewport, pageIndex, pushHistory, scale]
  );

  // --- LOGIKA IMAGE: TAMBAH, GESER (DRAG), UBAH UKURAN (RESIZE), CROP & HAPUS ---
  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    e.target.value = '';
    if (!selectedFile) return;

    try {
      const { dataUrl, width, height } = await normalizeImageFileToPng(selectedFile);
      placePngOverlayOnPage(dataUrl, width, height, 170);
    } catch (err) {
      console.error('Gagal memuat gambar:', err);
      alert('Gagal memuat file gambar. Pastikan format berupa PNG, JPG, atau WebP.');
    }
  };

  useEffect(() => {
    if (!imageTransformState || !activeViewport) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dx = e.clientX - imageTransformState.startX;
      const dy = e.clientY - imageTransformState.startY;

      setPageImages((prev) => ({
        ...prev,
        [pageIndex]: (prev[pageIndex] || []).map((img) => {
          if (img.id !== imageTransformState.imageId) return img;

          if (imageTransformState.mode === 'drag') {
            return {
              ...img,
              screenRect: {
                ...img.screenRect,
                x: Math.max(0, imageTransformState.origScreenX + dx),
                y: Math.max(0, imageTransformState.origScreenY + dy),
              },
            };
          } else {
            const aspect =
              imageTransformState.origScreenH / imageTransformState.origScreenW;
            const newW = Math.max(28, imageTransformState.origScreenW + dx);
            const newH = Math.max(28 * aspect, newW * aspect);
            return {
              ...img,
              screenRect: {
                ...img.screenRect,
                width: newW,
                height: newH,
              },
            };
          }
        }),
      }));
    };

    const handlePointerUp = () => {
      setPageImages((prev) => ({
        ...prev,
        [pageIndex]: (prev[pageIndex] || []).map((img) => {
          if (img.id !== imageTransformState.imageId) return img;
          const [pdfX, pdfY] = activeViewport.convertToPdfPoint(
            img.screenRect.x,
            img.screenRect.y + img.screenRect.height
          );
          return {
            ...img,
            pdfRect: {
              x: pdfX,
              y: pdfY,
              width: img.screenRect.width / scale,
              height: img.screenRect.height / scale,
            },
          };
        }),
      }));
      setImageTransformState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [imageTransformState, activeViewport, pageIndex, scale]);

  const handleOpenCropModal = (img: ImageOverlay) => {
    setCroppingImage(img);
    setCropBox({ x: 0.05, y: 0.05, width: 0.9, height: 0.9 });
  };

  const handleConfirmCrop = async () => {
    if (!croppingImage || !activeViewport) return;
    try {
      const { dataUrl, width, height } = await cropPngDataUrl(
        croppingImage.originalDataUrl,
        cropBox
      );
      pushHistory();

      const newAspect = height / width;
      const newScreenW = croppingImage.screenRect.width;
      const newScreenH = newScreenW * newAspect;
      const [pdfX, pdfY] = activeViewport.convertToPdfPoint(
        croppingImage.screenRect.x,
        croppingImage.screenRect.y + newScreenH
      );

      setPageImages((prev) => ({
        ...prev,
        [pageIndex]: (prev[pageIndex] || []).map((img) =>
          img.id === croppingImage.id
            ? {
                ...img,
                dataUrl,
                screenRect: {
                  ...img.screenRect,
                  width: newScreenW,
                  height: newScreenH,
                },
                pdfRect: {
                  x: pdfX,
                  y: pdfY,
                  width: newScreenW / scale,
                  height: newScreenH / scale,
                },
              }
            : img
        ),
      }));
      setCroppingImage(null);
    } catch (err) {
      console.error('Gagal memotong gambar:', err);
      alert('Terjadi kesalahan saat memotong gambar.');
    }
  };

  const handleDeleteImage = (imageId: string) => {
    pushHistory();
    setPageImages((prev) => ({
      ...prev,
      [pageIndex]: (prev[pageIndex] || []).filter((img) => img.id !== imageId),
    }));
    if (activeImageId === imageId) {
      setActiveImageId(null);
    }
  };

  // --- LOGIKA DRAW: PEN & HIGHLIGHT STABILO ---
  const handleDrawPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawMode) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = getPdfPointFromPointer(e.clientX, e.clientY);
    if (!pt) return;

    const activeColor = drawTool === 'highlight' ? highlightColor.value : penColor.value;
    const activeWidth = drawTool === 'highlight' ? highlightThickness : penThickness;
    const activeOpacity = drawTool === 'highlight' ? 0.38 : 1;

    setCurrentStroke({
      id: `stroke-${pageIndex}-${Date.now()}`,
      pageIndex,
      tool: drawTool,
      points: [pt],
      color: activeColor,
      strokeWidth: activeWidth,
      opacity: activeOpacity,
    });
  };

  const handleDrawPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawMode || !currentStroke) return;
    const pt = getPdfPointFromPointer(e.clientX, e.clientY);
    if (!pt) return;

    setCurrentStroke((prev) =>
      prev ? { ...prev, points: [...prev.points, pt] } : null
    );
  };

  const handleDrawPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawMode || !currentStroke) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    pushHistory();
    setPageDrawings((prev) => ({
      ...prev,
      [pageIndex]: [...(prev[pageIndex] || []), currentStroke],
    }));
    setCurrentStroke(null);
  };

  const handleClearPageDrawings = () => {
    if ((pageDrawings[pageIndex] || []).length === 0) return;
    pushHistory();
    setPageDrawings((prev) => ({
      ...prev,
      [pageIndex]: [],
    }));
  };

  // Handler mouse move & mouse up untuk menggeser (drag) teks
  useEffect(() => {
    if (!draggingState || !activeViewport) return;

    const handleMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - draggingState.startMouseX;
      const dy = e.clientY - draggingState.startMouseY;
      const newScreenX = Math.max(0, draggingState.origScreenX + dx);
      const newScreenY = Math.max(0, draggingState.origScreenY + dy);

      setPagesOverlays((prev) => ({
        ...prev,
        [pageIndex]: (prev[pageIndex] || []).map((item) =>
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

    const handleMouseUp = (e: MouseEvent) => {
      const dx = e.clientX - draggingState.startMouseX;
      const dy = e.clientY - draggingState.startMouseY;
      const finalScreenX = Math.max(0, draggingState.origScreenX + dx);
      const finalScreenY = Math.max(0, draggingState.origScreenY + dy);

      setPagesOverlays((prev) => ({
        ...prev,
        [pageIndex]: (prev[pageIndex] || []).map((item) => {
          if (item.id !== draggingState.itemId) return item;
          const baselineScreenY = finalScreenY + item.screenRect.height * 0.8;
          const [pdfX, pdfY] = activeViewport.convertToPdfPoint(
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
  }, [draggingState, activeViewport, pageIndex]);

  // Tambah kotak teks baru di posisi klik mana pun
  const handleAddTextAtPosition = (
    clientX: number,
    clientY: number,
    customBaselineScreenY?: number
  ) => {
    if (!activeViewport || !overlayContainerRef.current) return;

    const rect = overlayContainerRef.current.getBoundingClientRect();
    const clickX = Math.max(0, clientX - rect.left);
    const clickY = Math.max(0, clientY - rect.top);

    const existingItems = pagesOverlays[pageIndex] || [];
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
    const [pdfX, pdfY] = activeViewport.convertToPdfPoint(clickX, baselineScreenY);

    pushHistory();

    const newId = `added-${pageIndex}-${Date.now()}`;
    const initialText = 'Teks baru';
    const defaultColor = { r: 0, g: 0, b: 0 };

    const newItem: TextItemOverlay = {
      id: newId,
      pageIndex,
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
      [pageIndex]: [...(prev[pageIndex] || []), newItem],
    }));

    setIsAddTextMode(false);
    setActiveItemId(newId);
    pendingSelectionRef.current = { start: 0, end: initialText.length };
    setSelectionRange({ start: 0, end: initialText.length });
  };

  const handleDeleteItem = (targetItem: TextItemOverlay) => {
    pushHistory();
    if (targetItem.isAdded) {
      setPagesOverlays((prev) => ({
        ...prev,
        [pageIndex]: (prev[pageIndex] || []).filter(
          (item) => item.id !== targetItem.id
        ),
      }));
    } else {
      setPagesOverlays((prev) => ({
        ...prev,
        [pageIndex]: (prev[pageIndex] || []).map((item) =>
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

    const containerWidth = mainContainerRef.current.clientWidth - 32;
    const containerHeight = mainContainerRef.current.clientHeight - 32;

    const scaleX = containerWidth / unscaledViewport.width;
    const scaleY = containerHeight / unscaledViewport.height;
    const optimalScale = Math.max(0.4, Math.min(scaleX, scaleY, 2.5));

    setScale(Number(optimalScale.toFixed(2)));
  };

  const handleRotatePage = () => {
    pushHistory();
    setActiveItemId(null);
    setActiveImageId(null);
    setActiveShapeId(null);
    setActiveStampId(null);
    setPageRotations((prev) => ({
      ...prev,
      [pageIndex]: ((prev[pageIndex] || 0) + 90) % 360,
    }));
  };

  const handlePageJumpSubmit = () => {
    const parsed = parseInt(pageInput, 10);
    if (!isNaN(parsed) && numPages > 0) {
      const clamped = Math.min(Math.max(1, parsed), numPages);
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      setActiveItemId(null);
      setActiveImageId(null);
      setActiveShapeId(null);
      setActiveStampId(null);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const currentOverlays = pagesOverlays[pageIndex] || [];
  const currentDrawings = pageDrawings[pageIndex] || [];
  const currentImages = pageImages[pageIndex] || [];
  const currentShapes = pageShapes[pageIndex] || [];
  const currentStamps = pageStamps[pageIndex] || [];

  const activeItem = currentOverlays.find((item) => item.id === activeItemId) || null;
  const activeImage = currentImages.find((img) => img.id === activeImageId) || null;
  const activeShape = currentShapes.find((sh) => sh.id === activeShapeId) || null;
  const activeStamp = currentStamps.find((st) => st.id === activeStampId) || null;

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
      [pageIndex]: (prev[pageIndex] || []).map((item) => {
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
      [pageIndex]: (prev[pageIndex] || []).map((item) => {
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
    if (!pdfDoc) return;
    pushHistory();
    setActiveItemId(null);
    setActiveImageId(null);
    setActiveShapeId(null);
    setActiveStampId(null);

    setPageRotations({});
    setPageDrawings({});
    setPageImages({});
    setPageShapes({});
    setPageStamps({});

    if (canvasRef.current) {
      renderChainRef.current = renderChainRef.current
        .catch(() => {})
        .then(async () => {
          if (!canvasRef.current) return;
          const freshOverlays = await renderPageAndExtractText(
            pdfDoc,
            currentPage,
            canvasRef.current,
            scale,
            0
          );
          setPagesOverlays({ [pageIndex]: freshOverlays });
        });
    } else {
      setPagesOverlays({});
    }
  };

  const handleSavePdf = async (selectedQuality: PdfExportQuality) => {
    if (!originalBuffer) return;
    setIsSaveMenuOpen(false);
    setIsExporting(true);
    try {
      const pageBundles: PageExportBundle[] = Array.from(
        { length: numPages },
        (_, idx) => ({
          pageIndex: idx,
          rotationOffset: pageRotations[idx] || 0,
          editedItems: pagesOverlays[idx] || [],
          drawings: pageDrawings[idx] || [],
          images: pageImages[idx] || [],
          shapes: pageShapes[idx] || [],
          stamps: pageStamps[idx] || [],
        })
      );

      const allEditedItems = Object.values(pagesOverlays).flat();
      const allDrawings = Object.values(pageDrawings).flat();
      const allImages = Object.values(pageImages).flat();
      const allShapes = Object.values(pageShapes).flat();
      const allStamps = Object.values(pageStamps).flat();
      const rotatedPagesCount = Object.values(pageRotations).filter(
        (deg) => deg % 360 !== 0
      ).length;

      const totalChanges =
        allEditedItems.filter((i) => i.isEdited).length +
        allDrawings.length +
        allImages.length +
        allShapes.length +
        allStamps.length +
        rotatedPagesCount;

      const pdfBytes = await exportEditedPdf(
        originalBuffer,
        pageBundles,
        selectedQuality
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

  const totalTextEdits = Object.values(pagesOverlays)
    .flat()
    .filter((i) => i.isEdited).length;
  const totalStrokesCount = Object.values(pageDrawings).flat().length;
  const totalImagesCount = Object.values(pageImages).flat().length;
  const totalShapesCount = Object.values(pageShapes).flat().length;
  const totalStampsCount = Object.values(pageStamps).flat().length;
  const rotatedPagesCount = Object.values(pageRotations).filter(
    (deg) => deg % 360 !== 0
  ).length;
  const totalChangesCount =
    totalTextEdits +
    totalStrokesCount +
    totalImagesCount +
    totalShapesCount +
    totalStampsCount +
    rotatedPagesCount;

  const activeStyle = activeItem
    ? getStyleAtSelection(activeItem.segments, selectionRange.start, selectionRange.end)
    : null;

  const hasTextSelection = selectionRange.start !== selectionRange.end;

  // Render SVG Bentuk Dasar & Whiteout di kanvas layar
  const renderShapeSvg = (shape: ShapeOverlay, isDraft = false) => {
    if (!activeViewport) return null;

    const [sx1, sy1] = activeViewport.convertToViewportPoint(
      shape.startPdf.x,
      shape.startPdf.y
    );
    const [sx2, sy2] = activeViewport.convertToViewportPoint(
      shape.endPdf.x,
      shape.endPdf.y
    );

    const minX = Math.min(sx1, sx2);
    const minY = Math.min(sy1, sy2);
    const width = Math.abs(sx2 - sx1);
    const height = Math.abs(sy2 - sy1);

    const cssColor = `rgb(${Math.round(shape.color.r * 255)}, ${Math.round(
      shape.color.g * 255
    )}, ${Math.round(shape.color.b * 255)})`;

    const scaledStroke = shape.strokeWidth * scale;
    const isSelected = activeShapeId === shape.id;
    const isInteractive = !isDraft && !isDrawMode && !isShapeMode && !isAddTextMode;

    const interactiveHandlers = isInteractive
      ? {
          onClick: (e: React.MouseEvent) => {
            e.stopPropagation();
            setActiveItemId(null);
            setActiveImageId(null);
            setActiveStampId(null);
            setActiveShapeId(shape.id);
          },
          onPointerDown: (e: React.PointerEvent) => {
            e.stopPropagation();
            setActiveItemId(null);
            setActiveImageId(null);
            setActiveStampId(null);
            setActiveShapeId(shape.id);
            const pt = getPdfPointFromPointer(e.clientX, e.clientY);
            if (!pt) return;
            pushHistory();
            setShapeDragState({
              shapeId: shape.id,
              startPdfMouse: pt,
              origStartPdf: { ...shape.startPdf },
              origEndPdf: { ...shape.endPdf },
            });
          },
        }
      : {};

    return (
      <g
        key={shape.id}
        {...interactiveHandlers}
        className={isInteractive ? 'pointer-events-auto cursor-move' : 'pointer-events-none'}
      >
        {shape.type === 'whiteout' && (
          <rect
            x={minX}
            y={minY}
            width={Math.max(width, 2)}
            height={Math.max(height, 2)}
            fill="#FFFFFF"
            stroke={isSelected || isDraft ? '#B91C1C' : '#CBD5E1'}
            strokeWidth={1}
            strokeDasharray={isSelected ? undefined : '4 2'}
          />
        )}

        {shape.type === 'rect' && (
          <rect
            x={minX}
            y={minY}
            width={Math.max(width, 2)}
            height={Math.max(height, 2)}
            fill="transparent"
            stroke={cssColor}
            strokeWidth={scaledStroke}
          />
        )}

        {shape.type === 'circle' && (
          <ellipse
            cx={minX + width / 2}
            cy={minY + height / 2}
            rx={Math.max(width / 2, 1)}
            ry={Math.max(height / 2, 1)}
            fill="transparent"
            stroke={cssColor}
            strokeWidth={scaledStroke}
          />
        )}

        {shape.type === 'line' && (
          <g>
            <line
              x1={sx1}
              y1={sy1}
              x2={sx2}
              y2={sy2}
              stroke="transparent"
              strokeWidth={Math.max(14, scaledStroke + 10)}
            />
            <line
              x1={sx1}
              y1={sy1}
              x2={sx2}
              y2={sy2}
              stroke={cssColor}
              strokeWidth={scaledStroke}
              strokeLinecap="round"
            />
          </g>
        )}

        {shape.type === 'arrow' && (() => {
          const dx = sx2 - sx1;
          const dy = sy2 - sy1;
          const angle = Math.atan2(dy, dx);
          const headLen = Math.max(10 * scale, scaledStroke * 3.5);
          const headAngle = Math.PI / 6;
          const ax1 = sx2 - headLen * Math.cos(angle - headAngle);
          const ay1 = sy2 - headLen * Math.sin(angle - headAngle);
          const ax2 = sx2 - headLen * Math.cos(angle + headAngle);
          const ay2 = sy2 - headLen * Math.sin(angle + headAngle);

          return (
            <g>
              <line
                x1={sx1}
                y1={sy1}
                x2={sx2}
                y2={sy2}
                stroke="transparent"
                strokeWidth={Math.max(14, scaledStroke + 10)}
              />
              <line
                x1={sx1}
                y1={sy1}
                x2={sx2}
                y2={sy2}
                stroke={cssColor}
                strokeWidth={scaledStroke}
                strokeLinecap="round"
              />
              <polyline
                points={`${ax1},${ay1} ${sx2},${sy2} ${ax2},${ay2}`}
                fill="none"
                stroke={cssColor}
                strokeWidth={scaledStroke}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })()}

        {shape.type === 'check' && (
          <g>
            <rect
              x={minX}
              y={minY}
              width={Math.max(width, 10)}
              height={Math.max(height, 10)}
              fill="transparent"
            />
            <polyline
              points={`${minX + width * 0.18},${minY + height * 0.52} ${
                minX + width * 0.42
              },${minY + height * 0.78} ${minX + width * 0.85},${
                minY + height * 0.18
              }`}
              fill="none"
              stroke={cssColor}
              strokeWidth={scaledStroke}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}

        {shape.type === 'cross' && (
          <g>
            <rect
              x={minX}
              y={minY}
              width={Math.max(width, 10)}
              height={Math.max(height, 10)}
              fill="transparent"
            />
            <line
              x1={minX + width * 0.2}
              y1={minY + height * 0.2}
              x2={minX + width * 0.8}
              y2={minY + height * 0.8}
              stroke={cssColor}
              strokeWidth={scaledStroke}
              strokeLinecap="round"
            />
            <line
              x1={minX + width * 0.8}
              y1={minY + height * 0.2}
              x2={minX + width * 0.2}
              y2={minY + height * 0.8}
              stroke={cssColor}
              strokeWidth={scaledStroke}
              strokeLinecap="round"
            />
          </g>
        )}

        {isSelected && shape.type !== 'whiteout' && (
          <rect
            x={minX - 4}
            y={minY - 4}
            width={width + 8}
            height={height + 8}
            fill="none"
            stroke="#B91C1C"
            strokeWidth={1.5}
            strokeDasharray="3 2"
          />
        )}
      </g>
    );
  };

  const renderStrokeSvg = (stroke: DrawStroke) => {
    if (!activeViewport || stroke.points.length === 0) return null;

    const screenPoints = stroke.points.map((pt) => {
      const [sx, sy] = activeViewport.convertToViewportPoint(pt.x, pt.y);
      return { x: sx, y: sy };
    });

    const cssColor = `rgb(${Math.round(stroke.color.r * 255)}, ${Math.round(
      stroke.color.g * 255
    )}, ${Math.round(stroke.color.b * 255)})`;

    const scaledWidth = stroke.strokeWidth * scale;

    if (screenPoints.length === 1) {
      if (stroke.tool === 'highlight') {
        return (
          <rect
            key={stroke.id}
            x={screenPoints[0].x - scaledWidth / 2}
            y={screenPoints[0].y - scaledWidth / 2}
            width={scaledWidth}
            height={scaledWidth}
            fill={cssColor}
            fillOpacity={stroke.opacity}
          />
        );
      }
      return (
        <circle
          key={stroke.id}
          cx={screenPoints[0].x}
          cy={screenPoints[0].y}
          r={scaledWidth / 2}
          fill={cssColor}
          fillOpacity={stroke.opacity}
        />
      );
    }

    const pointsAttr = screenPoints.map((p) => `${p.x},${p.y}`).join(' ');

    return (
      <polyline
        key={stroke.id}
        points={pointsAttr}
        fill="none"
        stroke={cssColor}
        strokeWidth={scaledWidth}
        strokeOpacity={stroke.opacity}
        strokeLinecap={stroke.tool === 'highlight' ? 'butt' : 'round'}
        strokeLinejoin={stroke.tool === 'highlight' ? 'bevel' : 'round'}
      />
    );
  };

  const renderSaveDropdownMenu = () => (
    <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 z-50 text-slate-900">
      <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Pilih Kualitas & Ukuran File
      </div>

      <button
        type="button"
        onClick={() => handleSavePdf('compressed')}
        className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-red-50 transition flex flex-col gap-0.5 cursor-pointer group"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800 group-hover:text-red-700">
            Ukuran Kecil (Kompresi)
          </span>
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
            Rekomendasi
          </span>
        </div>
        <p className="text-[11px] text-slate-500 leading-snug">
          Resolusi gambar dioptimalkan agar file ringan.
        </p>
      </button>

      <div className="my-1 h-[1px] bg-slate-100" />

      <button
        type="button"
        onClick={() => handleSavePdf('high')}
        className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-red-50 transition flex flex-col gap-0.5 cursor-pointer group"
      >
        <span className="text-xs font-bold text-slate-800 group-hover:text-red-700">
          Kualitas Tinggi (HD)
        </span>
        <p className="text-[11px] text-slate-500 leading-snug">
          Mempertahankan resolusi asli tanpa kompresi, cocok untuk cetak (print).
        </p>
      </button>
    </div>
  );

  const isOverlayPointerBlocked = isDrawMode || isShapeMode;
  const hasSecondaryControls =
    isShapeMode ||
    isDrawMode ||
    Boolean(activeStamp) ||
    Boolean(activeShape) ||
    Boolean(activeImage) ||
    Boolean(activeItem && activeStyle);

  const annotationTools = [
    {
      id: 'text',
      label: isAddTextMode ? 'Batal' : 'Text',
      icon: Type,
      isActive: isAddTextMode,
      title: 'Klik lalu ketuk di mana saja pada dokumen untuk menambah teks baru',
      onClick: () => {
        setIsAddTextMode((prev) => !prev);
        setIsDrawMode(false);
        setIsShapeMode(false);
        setActiveItemId(null);
        setActiveImageId(null);
        setActiveShapeId(null);
        setActiveStampId(null);
      },
    },
    {
      id: 'draw',
      label: isDrawMode ? 'Selesai' : 'Draw',
      icon: PenTool,
      isActive: isDrawMode,
      title: 'Aktifkan mode coret-coret atau stabilo highlight revisi',
      onClick: () => {
        setIsDrawMode((prev) => !prev);
        setIsAddTextMode(false);
        setIsShapeMode(false);
        setActiveItemId(null);
        setActiveImageId(null);
        setActiveShapeId(null);
        setActiveStampId(null);
      },
    },
    {
      id: 'shapes',
      label: isShapeMode ? 'Selesai' : 'Shapes',
      icon: Shapes,
      isActive: isShapeMode,
      title: 'Tambahkan Kotak, Lingkaran, Panah, Centang Formulir, atau Whiteout Penutup',
      onClick: () => {
        setIsShapeMode((prev) => !prev);
        setIsAddTextMode(false);
        setIsDrawMode(false);
        setActiveItemId(null);
        setActiveImageId(null);
        setActiveShapeId(null);
        setActiveStampId(null);
      },
    },
  ];

  const insertTools = [
    {
      id: 'image',
      label: 'Image',
      icon: ImagePlus,
      isActive: false,
      title: 'Sisipkan gambar (PNG/JPG/WebP)',
      onClick: () => {
        setIsAddTextMode(false);
        setIsDrawMode(false);
        setIsShapeMode(false);
        setActiveItemId(null);
        setActiveShapeId(null);
        setActiveStampId(null);
        imageInputRef.current?.click();
      },
    },
    {
      id: 'signature',
      label: 'Signature',
      icon: Signature,
      isActive: false,
      title: 'Buat atau tempel tanda tangan digital',
      onClick: () => {
        setIsAddTextMode(false);
        setIsDrawMode(false);
        setIsShapeMode(false);
        setActiveItemId(null);
        setActiveShapeId(null);
        setActiveStampId(null);
        setIsSignatureModalOpen(true);
      },
    },
    {
      id: 'stamp',
      label: 'Stamp',
      icon: Stamp,
      isActive: false,
      title: 'Tambahkan Watermark Teks atau Stempel Dokumen',
      onClick: () => {
        setIsAddTextMode(false);
        setIsDrawMode(false);
        setIsShapeMode(false);
        setActiveItemId(null);
        setActiveImageId(null);
        setActiveShapeId(null);
        setIsStampModalOpen(true);
      },
    },
  ];

  const renderToolButton = (tool: {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isActive: boolean;
    title: string;
    onClick: () => void;
  }) => {
    const IconComp = tool.icon;
    return (
      <button
        key={tool.id}
        type="button"
        onClick={tool.onClick}
        title={tool.title}
        className={`group flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-[11px] sm:text-xs font-semibold border transition-all duration-150 cursor-pointer ${
          tool.isActive
            ? 'bg-red-700 text-white border-red-700 shadow-xs'
            : 'bg-slate-50/90 sm:bg-white text-slate-700 border-slate-200/90 hover:border-red-300 hover:bg-red-50/60 hover:text-red-700 sm:shadow-2xs'
        }`}
      >
        <span
          className={`flex items-center justify-center rounded sm:p-1 transition-colors ${
            tool.isActive
              ? 'sm:bg-white/15 text-white'
              : 'sm:bg-slate-100 text-slate-600 group-hover:sm:bg-red-100/70 group-hover:text-red-700'
          }`}
        >
          <IconComp className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
        </span>
        <span>{tool.label}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-col h-screen bg-slate-100">
      {/* Hidden Input untuk Pilih File Gambar Lokal */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleImageFileSelected}
        className="hidden"
      />

      {/* BARIS 1: TOP NAVBAR MERAH TUA */}
      <header className="bg-red-800 text-white border-b border-red-900/80 px-3 sm:px-5 h-13 flex items-center justify-between gap-2.5 z-30">
        {/* Kiri: Logo + Nama Aplikasi + Ganti File + Nama File PDF (Truncate otomatis di sisa ruang) */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="w-7 h-7 rounded-md bg-white p-0.5 flex items-center justify-center shrink-0">
              <img
                src="/logoEditinPDF.png"
                alt="Logo editinPDF"
                width={26}
                height={26}
                className="w-full h-full object-contain"
              />
            </div>
            <span className="text-sm font-bold tracking-tight text-white">
              editin<span className="text-red-200">PDF</span>
            </span>
          </div>

          <div className="h-4 w-[1px] bg-red-600/70 shrink-0" />

          <button
            type="button"
            onClick={onResetFile}
            className="flex items-center gap-1 text-xs font-medium text-white/95 hover:text-white bg-red-900/60 hover:bg-red-900 border border-red-600/70 px-2 py-1 rounded-md transition cursor-pointer shrink-0"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-red-200" />
            <span>Ganti File</span>
          </button>

          <span
            title={file.name}
            className="text-xs text-red-100/90 truncate min-w-0 flex-1 md:max-w-[230px]"
          >
            {file.name}
          </span>

          {totalChangesCount > 0 && (
            <span className="hidden xl:inline-flex items-center text-[11px] bg-red-950/50 text-red-100 border border-red-600/60 px-2 py-0.5 rounded-md font-medium shrink-0">
              {totalChangesCount} perubahan
            </span>
          )}
        </div>

        {/* Tengah (Desktop Only): Navigasi Halaman, Zoom, Fit & Rotate */}
        <div className="hidden md:flex items-center gap-1.5 text-xs shrink-0">
          <div className="flex items-center bg-red-900/55 border border-red-700/80 rounded-lg p-0.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => {
                setActiveItemId(null);
                setActiveImageId(null);
                setActiveShapeId(null);
                setActiveStampId(null);
                setCurrentPage((p) => p - 1);
              }}
              className="p-1 rounded-md text-red-100 hover:text-white hover:bg-red-800 disabled:opacity-35 transition cursor-pointer"
              title="Halaman Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1 px-1.5 font-medium text-red-100">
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
                className="w-8 text-center bg-white/95 border border-transparent focus:border-red-300 focus:outline-none rounded py-0.5 text-xs font-bold text-slate-900"
              />
              <span className="text-red-200">/ {numPages || 1}</span>
            </div>

            <button
              type="button"
              disabled={currentPage >= numPages}
              onClick={() => {
                setActiveItemId(null);
                setActiveImageId(null);
                setActiveShapeId(null);
                setActiveStampId(null);
                setCurrentPage((p) => p + 1);
              }}
              className="p-1 rounded-md text-red-100 hover:text-white hover:bg-red-800 disabled:opacity-35 transition cursor-pointer"
              title="Halaman Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center bg-red-900/55 border border-red-700/80 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() =>
                setScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))))
              }
              disabled={scale <= 0.5}
              className="p-1 rounded-md text-red-100 hover:text-white hover:bg-red-800 disabled:opacity-35 transition cursor-pointer"
              title="Perkecil (-25%)"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setScale(1.0)}
              title="Reset Zoom ke 100%"
              className="font-semibold px-1.5 text-white hover:text-red-200 min-w-[44px] text-center tabular-nums cursor-pointer"
            >
              {Math.round(scale * 100)}%
            </button>

            <button
              type="button"
              onClick={() =>
                setScale((s) => Math.min(3, Number((s + 0.25).toFixed(2))))
              }
              disabled={scale >= 3}
              className="p-1 rounded-md text-red-100 hover:text-white hover:bg-red-800 disabled:opacity-35 transition cursor-pointer"
              title="Perbesar (+25%)"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center bg-red-900/55 border border-red-700/80 rounded-lg p-0.5">
            <button
              type="button"
              onClick={handleFitToPage}
              className="flex items-center gap-1 px-2 py-1 rounded-md font-medium text-red-100 hover:text-white hover:bg-red-800 transition cursor-pointer"
              title="Sesuaikan Ukuran dengan Layar (Fit to Page)"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Fit</span>
            </button>

            <button
              type="button"
              onClick={handleRotatePage}
              className="flex items-center gap-1 px-2 py-1 rounded-md font-medium text-red-100 hover:text-white hover:bg-red-800 transition cursor-pointer"
              title="Putar Halaman 90° Searah Jarum Jam"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Rotate</span>
            </button>
          </div>
        </div>

        {/* Kanan (Desktop Only): Undo, Redo, Reset & Save PDF */}
        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          <div className="flex items-center bg-red-900/55 border border-red-700/80 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={handleUndo}
              disabled={pastHistory.length === 0}
              className="p-1 rounded-md text-red-100 hover:text-white hover:bg-red-800 disabled:opacity-35 transition cursor-pointer"
              title="Undo (Batalkan perubahan terakhir)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={futureHistory.length === 0}
              className="p-1 rounded-md text-red-100 hover:text-white hover:bg-red-800 disabled:opacity-35 transition cursor-pointer"
              title="Redo (Kembalikan perubahan yang dibatalkan)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetAll}
            disabled={totalChangesCount === 0}
            className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-100 hover:text-white hover:bg-red-900/70 disabled:opacity-35 rounded-lg transition cursor-pointer"
            title="Reset seluruh perubahan ke dokumen asli"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Reset</span>
          </button>

          <div ref={desktopSaveMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsSaveMenuOpen((prev) => !prev)}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-red-50 text-red-800 border border-white text-xs font-bold rounded-lg transition cursor-pointer disabled:opacity-50"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-red-700" />
              ) : (
                <Save className="w-3.5 h-3.5 text-red-700" />
              )}
              <span>Save PDF</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-red-700 transition-transform ${
                  isSaveMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isSaveMenuOpen && !isExporting && renderSaveDropdownMenu()}
          </div>
        </div>
      </header>

      {/* BARIS 2 (KHUSUS MOBILE): Halaman + Zoom In/Out + Fit + Rotate + Undo/Redo + Reset + Save (Tinggi Seragam h-7) */}
      <div className="md:hidden bg-white border-b border-slate-200 px-1.5 py-1.5 flex items-center justify-between gap-1 overflow-x-auto z-25">
        {/* Kiri: Navigasi Halaman + Zoom + Fit + Rotate */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Card Halaman */}
          <div className="h-7 flex items-center bg-slate-50 border border-slate-200 px-0.5 rounded-md shrink-0">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => {
                setActiveItemId(null);
                setActiveImageId(null);
                setActiveShapeId(null);
                setActiveStampId(null);
                setCurrentPage((p) => p - 1);
              }}
              className="h-5 w-5 flex items-center justify-center rounded text-slate-700 hover:bg-white hover:text-red-700 disabled:opacity-40 transition cursor-pointer"
              title="Halaman Sebelumnya"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>

            <div className="flex items-center gap-0.5 px-0.5 text-[10px] font-semibold text-slate-700">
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
                aria-label="Nomor Halaman Mobile"
                className="w-5 h-4.5 text-center bg-white border border-slate-300 focus:border-red-700 focus:outline-none rounded text-[10px] font-bold text-slate-900 leading-none"
              />
              <span className="text-slate-500">/{numPages || 1}</span>
            </div>

            <button
              type="button"
              disabled={currentPage >= numPages}
              onClick={() => {
                setActiveItemId(null);
                setActiveImageId(null);
                setActiveShapeId(null);
                setActiveStampId(null);
                setCurrentPage((p) => p + 1);
              }}
              className="h-5 w-5 flex items-center justify-center rounded text-slate-700 hover:bg-white hover:text-red-700 disabled:opacity-40 transition cursor-pointer"
              title="Halaman Berikutnya"
            >
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          {/* Card Zoom In & Zoom Out */}
          <div className="h-7 flex items-center bg-slate-50 border border-slate-200 px-0.5 rounded-md shrink-0">
            <button
              type="button"
              onClick={() =>
                setScale((s) => Math.max(0.4, Number((s - 0.15).toFixed(2))))
              }
              disabled={scale <= 0.4}
              className="h-5 w-5 flex items-center justify-center rounded text-slate-700 hover:bg-white hover:text-red-700 disabled:opacity-35 transition cursor-pointer"
              title="Perkecil"
            >
              <ZoomOut className="w-3 h-3" />
            </button>

            <button
              type="button"
              onClick={() => setScale(1.0)}
              title="Reset Zoom 100%"
              className="h-5 flex items-center text-[10px] font-semibold px-0.5 text-slate-700 hover:text-red-700 tabular-nums cursor-pointer"
            >
              {Math.round(scale * 100)}%
            </button>

            <button
              type="button"
              onClick={() =>
                setScale((s) => Math.min(3, Number((s + 0.15).toFixed(2))))
              }
              disabled={scale >= 3}
              className="h-5 w-5 flex items-center justify-center rounded text-slate-700 hover:bg-white hover:text-red-700 disabled:opacity-35 transition cursor-pointer"
              title="Perbesar"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
          </div>

          {/* Button Fit */}
          <button
            type="button"
            onClick={handleFitToPage}
            className="h-7 flex items-center justify-center gap-0.5 px-1.5 bg-slate-50 hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-200 rounded-md text-[10px] font-semibold transition cursor-pointer shrink-0"
            title="Sesuaikan Ukuran dengan Layar"
          >
            <Maximize2 className="w-3 h-3 shrink-0" />
            <span>Fit</span>
          </button>

          {/* Button Rotate dengan Teks */}
          <button
            type="button"
            onClick={handleRotatePage}
            className="h-7 flex items-center justify-center gap-0.5 px-1.5 bg-slate-50 hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-200 rounded-md text-[10px] font-semibold transition cursor-pointer shrink-0"
            title="Putar Halaman 90°"
          >
            <RotateCw className="w-3 h-3 shrink-0" />
            <span>Rotate</span>
          </button>
        </div>

        {/* Kanan: Undo, Redo, Reset & Save */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Card Undo & Redo */}
          <div className="h-7 flex items-center bg-slate-50 border border-slate-200 px-0.5 rounded-md shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={pastHistory.length === 0}
              className="h-5 w-5 flex items-center justify-center rounded text-slate-700 hover:bg-white hover:text-red-700 disabled:opacity-35 transition cursor-pointer"
              title="Undo"
            >
              <Undo2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={futureHistory.length === 0}
              className="h-5 w-5 flex items-center justify-center rounded text-slate-700 hover:bg-white hover:text-red-700 disabled:opacity-35 transition cursor-pointer"
              title="Redo"
            >
              <Redo2 className="w-3 h-3" />
            </button>
          </div>

          {/* Button Reset */}
          <button
            type="button"
            onClick={handleResetAll}
            disabled={totalChangesCount === 0}
            className="h-7 flex items-center justify-center gap-0.5 px-1.5 bg-slate-50 hover:bg-red-50 text-slate-700 hover:text-red-700 disabled:opacity-35 border border-slate-200 rounded-md text-[10px] font-semibold transition cursor-pointer shrink-0"
            title="Reset seluruh perubahan"
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span>Reset</span>
          </button>

          {/* Button Save */}
          <div ref={mobileSaveMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsSaveMenuOpen((prev) => !prev)}
              disabled={isExporting}
              className="h-7 flex items-center justify-center gap-1 px-2 bg-red-700 hover:bg-red-800 text-white border border-red-700 text-[10px] font-bold rounded-md disabled:opacity-50 transition cursor-pointer"
            >
              {isExporting ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Save className="w-3 h-3" />
              )}
              <span>Save</span>
            </button>

            {isSaveMenuOpen && !isExporting && renderSaveDropdownMenu()}
          </div>
        </div>
      </div>

      {/* BARIS 3: TOOLBAR TOOLS (Grid 3x2 Ramping di Mobile, Pill Dock Ber-outline & Pemisah di Desktop) */}
      <div
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-b border-slate-200 px-2.5 sm:px-4 py-1.5 sm:py-2 flex flex-col items-center justify-center z-20"
      >
        <div className="w-full max-w-sm sm:max-w-none sm:w-auto grid grid-cols-3 sm:inline-flex sm:flex-wrap items-center justify-center gap-1 sm:gap-2 sm:bg-slate-50/90 sm:px-2 sm:py-1.5 sm:rounded-xl sm:border sm:border-slate-200/90">
          {annotationTools.map(renderToolButton)}

          <div
            aria-hidden="true"
            className="hidden sm:block h-5 w-[1px] bg-slate-200 mx-0.5"
          />

          {insertTools.map(renderToolButton)}
        </div>

        {/* Sub-Toolbar Opsi Style / Warna / Pengaturan Aktif */}
        {hasSecondaryControls && (
          <div className="mt-2 pt-2 border-t border-slate-100 w-full flex flex-wrap items-center justify-center gap-2">
            {isShapeMode ? (
              <>
                <div className="flex items-center flex-wrap bg-slate-100 border border-slate-300 rounded-md p-0.5 gap-0.5">
                  {SHAPE_TOOLS.map((tool) => {
                    const IconComp = tool.icon;
                    const isActiveTool = selectedShapeTool === tool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => setSelectedShapeTool(tool.id)}
                        className={`flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded transition cursor-pointer ${
                          isActiveTool
                            ? 'bg-red-700 text-white shadow-2xs'
                            : 'text-slate-700 hover:bg-white hover:text-red-700'
                        }`}
                        title={tool.label}
                      >
                        <IconComp className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{tool.label}</span>
                      </button>
                    );
                  })}
                </div>

                {selectedShapeTool !== 'whiteout' && (
                  <>
                    <div className="h-4 w-[1px] bg-slate-300" />

                    <div className="flex items-center gap-1.5">
                      {PEN_COLORS.map((c) => {
                        const isSelectedColor = shapeColor.hex === c.hex;
                        return (
                          <button
                            key={c.hex}
                            type="button"
                            onClick={() =>
                              setShapeColor({ value: c.value, hex: c.hex })
                            }
                            style={{ backgroundColor: c.hex }}
                            className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                              isSelectedColor
                                ? 'ring-2 ring-offset-1 ring-red-700 scale-110 border-white'
                                : 'border-slate-300 hover:scale-105'
                            }`}
                            title={c.label}
                          />
                        );
                      })}
                    </div>

                    <div className="h-4 w-[1px] bg-slate-300" />

                    <div className="flex items-center gap-1 bg-slate-50 border border-slate-300 rounded-md px-1.5 py-1">
                      {PEN_SIZES.slice(0, 3).map((sz) => {
                        const isSelectedSize = shapeStrokeWidth === sz.width;
                        return (
                          <button
                            key={sz.width}
                            type="button"
                            onClick={() => setShapeStrokeWidth(sz.width)}
                            className={`w-6 h-6 rounded flex items-center justify-center transition cursor-pointer ${
                              isSelectedSize
                                ? 'bg-red-100 ring-1 ring-red-700'
                                : 'hover:bg-white'
                            }`}
                            title={sz.label}
                          >
                            <span
                              style={{
                                width: `${sz.dotPx}px`,
                                height: `${sz.dotPx}px`,
                                backgroundColor: shapeColor.hex,
                              }}
                              className="rounded-full block"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            ) : isDrawMode ? (
              <>
                <div
                  className="flex items-center bg-slate-100 border border-slate-300 rounded-md p-0.5"
                  role="group"
                  aria-label="Jenis Alat Gambar"
                >
                  <button
                    type="button"
                    onClick={() => setDrawTool('pen')}
                    className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded transition cursor-pointer ${
                      drawTool === 'pen'
                        ? 'bg-red-700 text-white shadow-2xs'
                        : 'text-slate-700 hover:bg-white hover:text-red-700'
                    }`}
                  >
                    <PenTool className="w-3 h-3" />
                    Pen
                  </button>

                  <button
                    type="button"
                    onClick={() => setDrawTool('highlight')}
                    className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded transition cursor-pointer ${
                      drawTool === 'highlight'
                        ? 'bg-red-700 text-white shadow-2xs'
                        : 'text-slate-700 hover:bg-white hover:text-red-700'
                    }`}
                  >
                    <Highlighter className="w-3 h-3" />
                    Highlight
                  </button>
                </div>

                <div className="h-4 w-[1px] bg-slate-300" />

                <div className="flex items-center gap-1.5">
                  {(drawTool === 'highlight' ? HIGHLIGHT_COLORS : PEN_COLORS).map(
                    (c) => {
                      const currentHex =
                        drawTool === 'highlight'
                          ? highlightColor.hex
                          : penColor.hex;
                      const isSelectedColor = currentHex === c.hex;

                      return (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => {
                            if (drawTool === 'highlight') {
                              setHighlightColor({ value: c.value, hex: c.hex });
                            } else {
                              setPenColor({ value: c.value, hex: c.hex });
                            }
                          }}
                          style={{ backgroundColor: c.hex }}
                          className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                            isSelectedColor
                              ? 'ring-2 ring-offset-1 ring-red-700 scale-110 border-white'
                              : 'border-slate-300 hover:scale-105'
                          }`}
                          title={c.label}
                        />
                      );
                    }
                  )}
                </div>

                <div className="h-4 w-[1px] bg-slate-300" />

                <div className="flex items-center gap-1 bg-slate-50 border border-slate-300 rounded-md px-1.5 py-1">
                  {(drawTool === 'highlight' ? HIGHLIGHT_SIZES : PEN_SIZES).map(
                    (sz) => {
                      const currentSize =
                        drawTool === 'highlight'
                          ? highlightThickness
                          : penThickness;
                      const isSelectedSize = currentSize === sz.width;

                      return (
                        <button
                          key={sz.width}
                          type="button"
                          onClick={() => {
                            if (drawTool === 'highlight') {
                              setHighlightThickness(sz.width);
                            } else {
                              setPenThickness(sz.width);
                            }
                          }}
                          className={`w-6 h-6 rounded flex items-center justify-center transition cursor-pointer ${
                            isSelectedSize
                              ? 'bg-red-100 ring-1 ring-red-700'
                              : 'hover:bg-white'
                          }`}
                          title={sz.label}
                        >
                          <span
                            style={{
                              width: `${sz.dotPx}px`,
                              height: `${sz.dotPx}px`,
                              backgroundColor:
                                drawTool === 'highlight'
                                  ? highlightColor.hex
                                  : penColor.hex,
                            }}
                            className="rounded-full block border border-slate-400/40"
                          />
                        </button>
                      );
                    }
                  )}
                </div>

                {currentDrawings.length > 0 && (
                  <>
                    <div className="h-4 w-[1px] bg-slate-300" />
                    <button
                      type="button"
                      onClick={handleClearPageDrawings}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-md transition cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      Hapus Coretan
                    </button>
                  </>
                )}
              </>
            ) : activeStamp ? (
              <>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  Seret stempel untuk memindah posisi
                </span>

                <button
                  type="button"
                  onClick={() => handleDeleteStamp(activeStamp.id, false)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-md transition cursor-pointer"
                  title="Hapus stempel di halaman ini"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Watermark
                </button>

                {numPages > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteStamp(activeStamp.id, true)}
                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 border border-slate-300 rounded-md transition cursor-pointer"
                    title="Hapus stempel seri ini dari seluruh halaman"
                  >
                    Hapus Semua Halaman
                  </button>
                )}
              </>
            ) : activeShape ? (
              <>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  Seret bentuk untuk memindah posisi
                </span>

                <button
                  type="button"
                  onClick={() => handleDeleteShape(activeShape.id)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-md transition cursor-pointer"
                  title="Hapus bentuk ini"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Bentuk
                </button>
              </>
            ) : activeImage ? (
              <>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  Seret untuk memindah · Tarik sudut kanan bawah untuk ukuran
                </span>

                <button
                  type="button"
                  onClick={() => handleOpenCropModal(activeImage)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 border border-slate-300 rounded-md transition cursor-pointer"
                  title="Potong (Crop) bagian gambar"
                >
                  <Crop className="w-3.5 h-3.5" />
                  Crop
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteImage(activeImage.id)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-md transition cursor-pointer"
                  title="Hapus elemen ini"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </>
            ) : activeItem && activeStyle ? (
              <>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  {hasTextSelection
                    ? 'Target: Teks Diblok'
                    : 'Target: Seluruh Baris'}
                </span>

                <div
                  className="flex items-center bg-slate-100 border border-slate-300 rounded-md p-0.5"
                  role="group"
                  aria-label="Jenis Font"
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

                <div className="flex items-center gap-1 bg-slate-50 border border-slate-300 rounded-md px-1 py-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleApplyStyleToSelection((seg) => ({
                        fontSize: Math.max(
                          6,
                          Number((seg.fontSize - 0.5).toFixed(1))
                        ),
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
                        fontSize: Math.min(
                          72,
                          Number((seg.fontSize + 0.5).toFixed(1))
                        ),
                      }))
                    }
                    className="p-1 hover:bg-white hover:text-red-700 rounded transition cursor-pointer"
                    title="Perbesar Ukuran Font"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="h-4 w-[1px] bg-slate-300" />

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleApplyStyleToSelection({
                        isBold: !activeStyle.isBold,
                      })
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
                      handleApplyStyleToSelection({
                        isItalic: !activeStyle.isItalic,
                      })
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

                <div className="flex items-center gap-1.5">
                  {TEXT_COLORS.map((color) => {
                    const isColorSelected =
                      Math.abs(activeStyle.textColor.r - color.value.r) < 0.05 &&
                      Math.abs(activeStyle.textColor.g - color.value.g) < 0.05 &&
                      Math.abs(activeStyle.textColor.b - color.value.b) < 0.05;

                    return (
                      <button
                        key={color.hex}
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
            ) : null}
          </div>
        )}
      </div>

      {/* BARIS 4: TEKS PETUNJUK DI BAWAH TOOLS */}
      <div className="bg-slate-100/95 border-b border-slate-200/80 px-3 py-1.5 flex items-center justify-center text-center">
        <p className="text-[11px] sm:text-xs font-medium text-slate-600">
          {isAddTextMode
            ? 'Ketuk di area mana pun pada halaman PDF untuk menyisipkan teks baru.'
            : isDrawMode
            ? 'Sentuh atau seret pada halaman PDF untuk menggambar atau memberi stabilo.'
            : isShapeMode
            ? 'Tarik garis pada halaman PDF untuk membuat bentuk atau menutup teks dengan whiteout.'
            : 'Ketuk teks untuk mengedit, atau gunakan tool yang tersedia'}
        </p>
      </div>

      {/* Workspace Canvas Area (Mendukung Pinch-to-Zoom 2 Jari) */}
      <main
        ref={mainContainerRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="flex-1 overflow-auto p-3 sm:p-8 flex justify-center items-start"
        onClick={() => {
          setActiveItemId(null);
          setActiveImageId(null);
          setActiveShapeId(null);
          setActiveStampId(null);
          setIsAddTextMode(false);
        }}
      >
        <div
          ref={overlayContainerRef}
          style={
            pinchPreviewRatio !== 1
              ? {
                  transform: `scale(${pinchPreviewRatio})`,
                  transformOrigin: 'top center',
                }
              : undefined
          }
          onClick={(e) => {
            if (isAddTextMode) {
              e.stopPropagation();
              handleAddTextAtPosition(e.clientX, e.clientY);
            }
          }}
          className={`relative shadow-xl bg-white inline-block transition-transform duration-75 ${
            isAddTextMode ? 'cursor-crosshair ring-2 ring-red-400' : ''
          }`}
        >
          {isRendering && (
            <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-30">
              <Loader2 className="w-8 h-8 text-red-700 animate-spin" />
            </div>
          )}

          {/* Layer 1: Canvas PDF.js */}
          <canvas
            ref={canvasRef}
            style={{
              width: activeViewport ? `${activeViewport.width}px` : undefined,
              height: activeViewport ? `${activeViewport.height}px` : undefined,
            }}
            className="block bg-white shadow-md"
          />

          {/* Layer 2: Overlay Kotak Teks Interaktif */}
          <div className="absolute inset-0">
            {currentOverlays.map((item) => {
              if (item.isAdded || !item.isEdited) return null;
              const isMoved =
                Math.abs(item.pdfRect.x - item.originalPdfRect.x) > 0.5 ||
                Math.abs(item.pdfRect.y - item.originalPdfRect.y) > 0.5;
              const isDeleted = item.segments.every((s) => s.text.trim() === '');

              if (!isMoved && !isDeleted) return null;

              const bgRgb = `rgb(${Math.round(
                item.backgroundColor.r * 255
              )}, ${Math.round(item.backgroundColor.g * 255)}, ${Math.round(
                item.backgroundColor.b * 255
              )})`;

              const dxScreen = (item.pdfRect.x - item.originalPdfRect.x) * scale;
              const dyScreen =
                -(item.pdfRect.y - item.originalPdfRect.y) * scale;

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

            {currentOverlays.map((item) => {
              const isSelected = activeItemId === item.id;
              const isDeleted =
                !item.isAdded &&
                item.isEdited &&
                item.segments.every((s) => s.text === '');

              if (isDeleted && !isSelected) return null;

              const bgRgb = `rgb(${Math.round(
                item.backgroundColor.r * 255
              )}, ${Math.round(item.backgroundColor.g * 255)}, ${Math.round(
                item.backgroundColor.b * 255
              )})`;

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
                    if (isOverlayPointerBlocked) return;
                    if (isAddTextMode) {
                      handleAddTextAtPosition(
                        e.clientX,
                        e.clientY,
                        item.screenRect.y
                      );
                      return;
                    }

                    setActiveImageId(null);
                    setActiveShapeId(null);
                    setActiveStampId(null);
                    if (activeItemId !== item.id) {
                      setActiveItemId(item.id);
                      const fullLen = item.segments.reduce(
                        (acc, s) => acc + s.text.length,
                        0
                      );
                      pendingSelectionRef.current = {
                        start: fullLen,
                        end: fullLen,
                      };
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
                    isOverlayPointerBlocked
                      ? 'pointer-events-none'
                      : isAddTextMode
                      ? 'cursor-crosshair'
                      : 'cursor-text'
                  } ${
                    isSelected
                      ? 'ring-2 ring-red-700 z-20 pr-1 bg-white/90'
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

          {/* Layer 3: Overlay Gambar & Tanda Tangan */}
          <div className="absolute inset-0 pointer-events-none">
            {currentImages.map((img) => {
              const isImgSelected = activeImageId === img.id;
              return (
                <div
                  key={img.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isOverlayPointerBlocked) return;
                    setActiveItemId(null);
                    setActiveShapeId(null);
                    setActiveStampId(null);
                    setIsAddTextMode(false);
                    setActiveImageId(img.id);
                  }}
                  onPointerDown={(e) => {
                    if (isOverlayPointerBlocked) return;
                    e.stopPropagation();
                    setActiveItemId(null);
                    setActiveShapeId(null);
                    setActiveStampId(null);
                    setIsAddTextMode(false);
                    setActiveImageId(img.id);
                    pushHistory();
                    setImageTransformState({
                      imageId: img.id,
                      mode: 'drag',
                      startX: e.clientX,
                      startY: e.clientY,
                      origScreenX: img.screenRect.x,
                      origScreenY: img.screenRect.y,
                      origScreenW: img.screenRect.width,
                      origScreenH: img.screenRect.height,
                    });
                  }}
                  style={{
                    position: 'absolute',
                    left: `${img.screenRect.x}px`,
                    top: `${img.screenRect.y}px`,
                    width: `${img.screenRect.width}px`,
                    height: `${img.screenRect.height}px`,
                    touchAction: 'none',
                  }}
                  className={`select-none ${
                    isOverlayPointerBlocked
                      ? 'pointer-events-none'
                      : 'pointer-events-auto cursor-move'
                  } ${
                    isImgSelected
                      ? 'ring-2 ring-red-700 z-20'
                      : 'hover:ring-1 hover:ring-red-400 z-12'
                  }`}
                >
                  <img
                    src={img.dataUrl}
                    alt="PDF Overlay"
                    draggable={false}
                    className="w-full h-full object-fill block pointer-events-none"
                  />

                  {isImgSelected && (
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        pushHistory();
                        setImageTransformState({
                          imageId: img.id,
                          mode: 'resize',
                          startX: e.clientX,
                          startY: e.clientY,
                          origScreenX: img.screenRect.x,
                          origScreenY: img.screenRect.y,
                          origScreenW: img.screenRect.width,
                          origScreenH: img.screenRect.height,
                        });
                      }}
                      className="absolute -bottom-2 -right-2 w-4 h-4 bg-red-700 border-2 border-white rounded-xs shadow cursor-nwse-resize"
                      title="Tarik untuk mengubah ukuran"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Layer 4: Overlay Watermark Teks & Stempel Dokumen */}
          {activeViewport && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {currentStamps.map((stamp) => {
                const [cx, cy] = activeViewport.convertToViewportPoint(
                  stamp.centerPdf.x,
                  stamp.centerPdf.y
                );
                const cssColor = `rgb(${Math.round(
                  stamp.color.r * 255
                )}, ${Math.round(stamp.color.g * 255)}, ${Math.round(
                  stamp.color.b * 255
                )})`;
                const isStampSelected = activeStampId === stamp.id;
                const scaledFont = stamp.fontSize * scale;
                const scaledSub =
                  Math.max(10, Math.round(stamp.fontSize * 0.28)) * scale;

                return (
                  <div
                    key={stamp.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isOverlayPointerBlocked) return;
                      setActiveItemId(null);
                      setActiveImageId(null);
                      setActiveShapeId(null);
                      setIsAddTextMode(false);
                      setActiveStampId(stamp.id);
                    }}
                    onPointerDown={(e) => {
                      if (isOverlayPointerBlocked) return;
                      e.stopPropagation();
                      setActiveItemId(null);
                      setActiveImageId(null);
                      setActiveShapeId(null);
                      setIsAddTextMode(false);
                      setActiveStampId(stamp.id);
                      const pt = getPdfPointFromPointer(e.clientX, e.clientY);
                      if (!pt) return;
                      pushHistory();
                      setStampDragState({
                        stampId: stamp.id,
                        startPdfMouse: pt,
                        origCenterPdf: { ...stamp.centerPdf },
                      });
                    }}
                    style={{
                      position: 'absolute',
                      left: `${cx}px`,
                      top: `${cy}px`,
                      transform: `translate(-50%, -50%) rotate(${stamp.rotationDeg}deg)`,
                      opacity: stamp.opacity,
                      color: cssColor,
                      borderColor: stamp.hasBorder ? cssColor : 'transparent',
                      borderWidth: stamp.hasBorder
                        ? `${Math.max(2, stamp.fontSize * 0.06) * scale}px`
                        : '0px',
                      padding: `${8 * scale}px ${14 * scale}px`,
                      touchAction: 'none',
                    }}
                    className={`select-none flex flex-col items-center justify-center whitespace-nowrap ${
                      isOverlayPointerBlocked
                        ? 'pointer-events-none'
                        : 'pointer-events-auto cursor-move'
                    } ${
                      isStampSelected
                        ? 'ring-2 ring-offset-2 ring-red-700 z-20'
                        : 'hover:ring-1 hover:ring-red-400 z-14'
                    }`}
                  >
                    <span
                      style={{ fontSize: `${scaledFont}px`, lineHeight: 1 }}
                      className="font-bold tracking-wider uppercase font-sans"
                    >
                      {stamp.text}
                    </span>
                    {stamp.subtext && (
                      <span
                        style={{
                          fontSize: `${scaledSub}px`,
                          marginTop: `${4 * scale}px`,
                          lineHeight: 1,
                        }}
                        className="font-bold tracking-widest uppercase font-sans"
                      >
                        {stamp.subtext}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Layer 5: SVG Vector Layer (Shapes, Whiteout, Pen & Highlight) */}
          <svg
            onPointerDown={(e) => {
              if (isDrawMode) handleDrawPointerDown(e);
              else if (isShapeMode) handleShapePointerDown(e);
            }}
            onPointerMove={(e) => {
              if (isDrawMode) handleDrawPointerMove(e);
              else if (isShapeMode) handleShapePointerMove(e);
            }}
            onPointerUp={(e) => {
              if (isDrawMode) handleDrawPointerUp(e);
              else if (isShapeMode) handleShapePointerUp(e);
            }}
            onClick={(e) => {
              if (isOverlayPointerBlocked) e.stopPropagation();
            }}
            style={{ touchAction: isOverlayPointerBlocked ? 'none' : 'auto' }}
            className={`absolute inset-0 w-full h-full ${
              isOverlayPointerBlocked
                ? 'pointer-events-auto cursor-crosshair z-25'
                : 'pointer-events-none z-15'
            }`}
          >
            {/* Render Whiteout terlebih dahulu */}
            {currentShapes
              .filter((sh) => sh.type === 'whiteout')
              .map((sh) => renderShapeSvg(sh))}
            {draftShape &&
              draftShape.type === 'whiteout' &&
              renderShapeSvg(draftShape, true)}

            {/* Render Bentuk Lainnya */}
            {currentShapes
              .filter((sh) => sh.type !== 'whiteout')
              .map((sh) => renderShapeSvg(sh))}
            {draftShape &&
              draftShape.type !== 'whiteout' &&
              renderShapeSvg(draftShape, true)}

            {/* Render Coretan Pen & Highlight */}
            {currentDrawings.map((stroke) => renderStrokeSvg(stroke))}
            {currentStroke && renderStrokeSvg(currentStroke)}
          </svg>
        </div>
      </main>

      {/* Modal Tanda Tangan Digital (Signature Pad) */}
      <SignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => setIsSignatureModalOpen(false)}
        onApplySignature={(dataUrl, width, height) => {
          placePngOverlayOnPage(dataUrl, width, height, 140);
        }}
      />

      {/* Modal Watermark Teks & Stempel Dokumen */}
      <StampModal
        isOpen={isStampModalOpen}
        totalPages={numPages || 1}
        currentPage={currentPage}
        onClose={() => setIsStampModalOpen(false)}
        onApplyStamp={handleApplyStampConfig}
      />

      {/* Modal Potong Gambar (Crop Image) */}
      {croppingImage && (
        <div
          onClick={() => setCroppingImage(null)}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 font-bold text-slate-800 text-sm">
                <Crop className="w-4 h-4 text-red-700" />
                Potong Gambar (Crop)
              </div>
              <button
                type="button"
                onClick={() => setCroppingImage(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative mx-auto bg-slate-100 border border-slate-300 rounded-lg overflow-hidden max-h-[280px] flex items-center justify-center">
              <div className="relative inline-block">
                <img
                  src={croppingImage.originalDataUrl}
                  alt="Crop Preview"
                  className="max-h-[260px] w-auto block select-none opacity-45"
                />
                <div
                  style={{
                    left: `${cropBox.x * 100}%`,
                    top: `${cropBox.y * 100}%`,
                    width: `${cropBox.width * 100}%`,
                    height: `${cropBox.height * 100}%`,
                  }}
                  className="absolute border-2 border-red-600 shadow-[0_0_0_9999px_rgba(15,23,42,0.35)] pointer-events-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-1 font-medium text-slate-700">
                Batas Kiri ({Math.round(cropBox.x * 100)}%)
                <input
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.01}
                  value={cropBox.x}
                  onChange={(e) => {
                    const nextX = Number(e.target.value);
                    setCropBox((prev) => ({
                      ...prev,
                      x: nextX,
                      width: Math.min(prev.width, 1 - nextX),
                    }));
                  }}
                  className="accent-red-700"
                />
              </label>

              <label className="flex flex-col gap-1 font-medium text-slate-700">
                Lebar Area ({Math.round(cropBox.width * 100)}%)
                <input
                  type="range"
                  min={0.1}
                  max={1 - cropBox.x}
                  step={0.01}
                  value={cropBox.width}
                  onChange={(e) =>
                    setCropBox((prev) => ({
                      ...prev,
                      width: Number(e.target.value),
                    }))
                  }
                  className="accent-red-700"
                />
              </label>

              <label className="flex flex-col gap-1 font-medium text-slate-700">
                Batas Atas ({Math.round(cropBox.y * 100)}%)
                <input
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.01}
                  value={cropBox.y}
                  onChange={(e) => {
                    const nextY = Number(e.target.value);
                    setCropBox((prev) => ({
                      ...prev,
                      y: nextY,
                      height: Math.min(prev.height, 1 - nextY),
                    }));
                  }}
                  className="accent-red-700"
                />
              </label>

              <label className="flex flex-col gap-1 font-medium text-slate-700">
                Tinggi Area ({Math.round(cropBox.height * 100)}%)
                <input
                  type="range"
                  min={0.1}
                  max={1 - cropBox.y}
                  step={0.01}
                  value={cropBox.height}
                  onChange={(e) =>
                    setCropBox((prev) => ({
                      ...prev,
                      height: Number(e.target.value),
                    }))
                  }
                  className="accent-red-700"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCroppingImage(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmCrop}
                className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-red-700 hover:bg-red-800 text-white rounded-lg transition cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Terapkan Crop
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}