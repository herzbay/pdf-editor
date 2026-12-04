export type DetectedFontFamily = 'serif' | 'sans' | 'mono';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface TextSegment {
  text: string;
  fontFamily: DetectedFontFamily;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  textColor: RgbColor;
}

export interface TextItemOverlay {
  id: string;
  pageIndex: number;
  originalText: string;
  segments: TextSegment[];
  screenRect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  pdfRect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  originalPdfRect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  fontSize: number;
  fontFamily: DetectedFontFamily;
  isBold: boolean;
  isItalic: boolean;
  backgroundColor: RgbColor;
  textColor: RgbColor;
  isEdited: boolean;
  isAdded?: boolean;
}

export type DrawToolType = 'pen' | 'highlight';

export interface DrawStroke {
  id: string;
  pageIndex: number;
  tool: DrawToolType;
  points: { x: number; y: number }[];
  color: RgbColor;
  strokeWidth: number;
  opacity: number;
}

export interface ImageOverlay {
  id: string;
  pageIndex: number;
  dataUrl: string;
  originalDataUrl: string;
  screenRect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  pdfRect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export type ShapeType =
  | 'rect'
  | 'circle'
  | 'line'
  | 'arrow'
  | 'check'
  | 'cross'
  | 'whiteout';

export interface ShapeOverlay {
  id: string;
  pageIndex: number;
  type: ShapeType;
  startPdf: { x: number; y: number };
  endPdf: { x: number; y: number };
  color: RgbColor;
  strokeWidth: number;
}

export interface StampOverlay {
  id: string;
  pageIndex: number;
  text: string;
  subtext?: string;
  centerPdf: { x: number; y: number };
  fontSize: number;
  rotationDeg: number;
  opacity: number;
  color: RgbColor;
  hasBorder: boolean;
}

export interface StampConfigPayload {
  text: string;
  subtext?: string;
  fontSize: number;
  rotationDeg: number;
  opacity: number;
  color: RgbColor;
  hasBorder: boolean;
  applyToAllPages: boolean;
}

export type PdfExportQuality = 'compressed' | 'high';