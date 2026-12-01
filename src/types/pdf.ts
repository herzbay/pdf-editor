export type DetectedFontFamily = 'serif' | 'sans' | 'mono';

export type DrawToolType = 'pen' | 'highlight';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface PdfPoint {
  x: number;
  y: number;
}

export interface DrawStroke {
  id: string;
  pageIndex: number;
  tool: DrawToolType;
  points: PdfPoint[]; 
  color: RgbColor;
  strokeWidth: number; 
  opacity: number; 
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