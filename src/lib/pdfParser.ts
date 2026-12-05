import type { PDFDocumentProxy } from 'pdfjs-dist';
import { DetectedFontFamily, TextItemOverlay } from '@/types/pdf';

async function getPdfJs() {
  const pdfjsLib = await import('pdfjs-dist');
  if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  }
  return pdfjsLib;
}

export async function loadPdfDocument(
  arrayBuffer: ArrayBuffer
): Promise<PDFDocumentProxy> {
  const pdfjsLib = await getPdfJs();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    // Mencegah blank canvas & rendering error pada Safari iOS / WebKit
    isOffscreenCanvasSupported: false,
    useSystemFonts: true,
  });
  return await loadingTask.promise;
}

function detectFontMetadata(
  fontName: string,
  styles: Record<string, any>
): { fontFamily: DetectedFontFamily; isBold: boolean; isItalic: boolean } {
  const styleObj = styles?.[fontName];
  const rawName = `${fontName} ${styleObj?.fontFamily || ''}`.toLowerCase();

  let fontFamily: DetectedFontFamily = 'sans';
  if (
    rawName.includes('times') ||
    rawName.includes('serif') ||
    rawName.includes('georgia') ||
    rawName.includes('garamond') ||
    rawName.includes('cambria') ||
    rawName.includes('palatino') ||
    rawName.includes('roman')
  ) {
    fontFamily = 'serif';
  } else if (
    rawName.includes('courier') ||
    rawName.includes('mono') ||
    rawName.includes('consolas') ||
    rawName.includes('typewriter')
  ) {
    fontFamily = 'mono';
  }

  const isBold =
    rawName.includes('bold') ||
    rawName.includes('black') ||
    rawName.includes('heavy') ||
    rawName.includes('700');

  const isItalic = rawName.includes('italic') || rawName.includes('oblique');

  return { fontFamily, isBold, isItalic };
}

export async function renderPageAndExtractText(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number = 1.5,
  rotationOffset: number = 0
): Promise<TextItemOverlay[]> {
  const page = await pdfDoc.getPage(pageNumber);
  const totalRotation = (page.rotate + rotationOffset) % 360;
  const viewport = page.getViewport({ scale, rotation: totalRotation });

  const context = canvas.getContext('2d', {
    willReadFrequently: true,
    alpha: false,
  });
  if (!context) throw new Error('Canvas context tidak tersedia');

  const MAX_CANVAS_PIXELS = 12_000_000;
  const rawDpr =
    typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

  let outputScale = rawDpr;
  const totalPixels =
    viewport.width * outputScale * (viewport.height * outputScale);

  if (totalPixels > MAX_CANVAS_PIXELS) {
    outputScale = Math.sqrt(
      MAX_CANVAS_PIXELS / Math.max(1, viewport.width * viewport.height)
    );
  }

  const cssWidth = Math.floor(viewport.width);
  const cssHeight = Math.floor(viewport.height);

  canvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
  canvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;

  context.save();
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.restore();

  const transform =
    outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

  await page.render({
    canvasContext: context,
    canvas: canvas,
    viewport: viewport,
    transform,
  }).promise;

  const textContent = await page.getTextContent();
  const styles = (textContent as any).styles || {};
  const overlays: TextItemOverlay[] = [];

  textContent.items.forEach((item: any, index: number) => {
    const str = item.str;
    if (!str || str.trim() === '') return;

    const tx = item.transform;
    const pdfX = tx[4];
    const pdfY = tx[5];
    const pdfWidth = item.width;
    const pdfHeight = Math.hypot(tx[2], tx[3]);

    const bottomLeft = viewport.convertToViewportPoint(
      pdfX,
      pdfY - pdfHeight * 0.22
    );
    const topRight = viewport.convertToViewportPoint(
      pdfX + pdfWidth,
      pdfY + pdfHeight * 0.95
    );

    const minX = Math.min(bottomLeft[0], topRight[0]);
    const minY = Math.min(bottomLeft[1], topRight[1]);
    const width = Math.abs(topRight[0] - bottomLeft[0]);
    const height = Math.abs(topRight[1] - bottomLeft[1]);

    const sampleX = Math.min(
      canvas.width - 1,
      Math.max(0, Math.floor((minX - 2) * outputScale))
    );
    const sampleY = Math.min(
      canvas.height - 1,
      Math.max(0, Math.floor((minY - 2) * outputScale))
    );

    let bgR = 1;
    let bgG = 1;
    let bgB = 1;
    try {
      const pixel = context.getImageData(sampleX, sampleY, 1, 1).data;
      bgR = pixel[0] / 255;
      bgG = pixel[1] / 255;
      bgB = pixel[2] / 255;
    } catch {
      // Fallback putih bersih jika sampling piksel gagal di WebKit
    }

    const { fontFamily, isBold, isItalic } = detectFontMetadata(
      item.fontName || '',
      styles
    );

    const defaultColor = { r: 0, g: 0, b: 0 };

    overlays.push({
      id: `page-${pageNumber}-item-${index}`,
      pageIndex: pageNumber - 1,
      originalText: str,
      segments: [
        {
          text: str,
          fontFamily,
          fontSize: pdfHeight,
          isBold,
          isItalic,
          textColor: defaultColor,
        },
      ],
      screenRect: {
        x: minX,
        y: minY,
        width: Math.max(width, 10),
        height: Math.max(height, 10),
      },
      pdfRect: {
        x: pdfX,
        y: pdfY,
        width: pdfWidth,
        height: pdfHeight,
      },
      originalPdfRect: {
        x: pdfX,
        y: pdfY,
        width: pdfWidth,
        height: pdfHeight,
      },
      fontSize: pdfHeight,
      fontFamily,
      isBold,
      isItalic,
      backgroundColor: {
        r: bgR,
        g: bgG,
        b: bgB,
      },
      textColor: defaultColor,
      isEdited: false,
    });
  });

  return overlays;
}