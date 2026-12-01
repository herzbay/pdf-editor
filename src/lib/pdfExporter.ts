import {
  PDFDocument,
  rgb,
  StandardFonts,
  PDFFont,
  degrees,
  LineCapStyle,
} from 'pdf-lib';
import { DrawStroke, ImageOverlay, TextItemOverlay } from '@/types/pdf';

export async function exportEditedPdf(
  originalArrayBuffer: ArrayBuffer,
  editedItems: TextItemOverlay[],
  pageRotations: Record<number, number> = {},
  drawings: DrawStroke[] = [],
  images: ImageOverlay[] = []
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(originalArrayBuffer);
  const pages = pdfDoc.getPages();

  // 1. Terapkan rotasi halaman jika ada
  Object.entries(pageRotations).forEach(([pageNumStr, offsetDeg]) => {
    const pageIndex = Number(pageNumStr) - 1;
    const page = pages[pageIndex];
    if (page && offsetDeg % 360 !== 0) {
      const currentAngle = page.getRotation().angle;
      page.setRotation(degrees((currentAngle + offsetDeg) % 360));
    }
  });

  const fonts: Record<string, PDFFont> = {
    'sans-normal': await pdfDoc.embedFont(StandardFonts.Helvetica),
    'sans-bold': await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    'sans-italic': await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
    'sans-bold-italic': await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique),

    'serif-normal': await pdfDoc.embedFont(StandardFonts.TimesRoman),
    'serif-bold': await pdfDoc.embedFont(StandardFonts.TimesRomanBold),
    'serif-italic': await pdfDoc.embedFont(StandardFonts.TimesRomanItalic),
    'serif-bold-italic': await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic),

    'mono-normal': await pdfDoc.embedFont(StandardFonts.Courier),
    'mono-bold': await pdfDoc.embedFont(StandardFonts.CourierBold),
    'mono-italic': await pdfDoc.embedFont(StandardFonts.CourierOblique),
    'mono-bold-italic': await pdfDoc.embedFont(StandardFonts.CourierBoldOblique),
  };

  // 2. Proses edit teks & tambah teks
  const modifiedItems = editedItems.filter((item) => item.isEdited);

  for (const item of modifiedItems) {
    const page = pages[item.pageIndex];
    if (!page) continue;

    const fullText = item.segments.map((s) => s.text).join('');
    if (item.isAdded && fullText.trim() === '') continue;

    if (!item.isAdded) {
      const orig = item.originalPdfRect || item.pdfRect;
      const { r, g, b } = item.backgroundColor;
      page.drawRectangle({
        x: orig.x - 1,
        y: orig.y - orig.height * 0.25,
        width: orig.width + 3,
        height: orig.height * 1.25,
        color: rgb(r, g, b),
      });
    }

    if (fullText.trim() === '') continue;

    let currentX = item.pdfRect.x;
    const targetY = item.pdfRect.y;

    for (const seg of item.segments) {
      if (!seg.text) continue;

      let styleSuffix = 'normal';
      if (seg.isBold && seg.isItalic) styleSuffix = 'bold-italic';
      else if (seg.isBold) styleSuffix = 'bold';
      else if (seg.isItalic) styleSuffix = 'italic';

      const selectedFont =
        fonts[`${seg.fontFamily}-${styleSuffix}`] || fonts['serif-normal'];

      page.drawText(seg.text, {
        x: currentX,
        y: targetY,
        size: seg.fontSize,
        font: selectedFont,
        color: rgb(seg.textColor.r, seg.textColor.g, seg.textColor.b),
      });

      const segWidth = selectedFont.widthOfTextAtSize(seg.text, seg.fontSize);
      currentX += segWidth;
    }
  }

  // 3. Tanamkan gambar (Add Image) ke halaman PDF
  for (const imgItem of images) {
    const page = pages[imgItem.pageIndex];
    if (!page || !imgItem.dataUrl) continue;

    const base64Data = imgItem.dataUrl.split(',')[1];
    if (!base64Data) continue;

    const binaryString = atob(base64Data);
    const pngBytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      pngBytes[i] = binaryString.charCodeAt(i);
    }

    const embeddedImage = await pdfDoc.embedPng(pngBytes);
    page.drawImage(embeddedImage, {
      x: imgItem.pdfRect.x,
      y: imgItem.pdfRect.y,
      width: imgItem.pdfRect.width,
      height: imgItem.pdfRect.height,
    });
  }

  // 4. Gambar seluruh coretan (Pen & Highlight Stabilo) ke halaman PDF
  for (const stroke of drawings) {
    const page = pages[stroke.pageIndex];
    if (!page || stroke.points.length === 0) continue;

    const strokeColor = rgb(stroke.color.r, stroke.color.g, stroke.color.b);
    const capStyle =
      stroke.tool === 'highlight' ? LineCapStyle.Butt : LineCapStyle.Round;

    if (stroke.points.length === 1) {
      if (stroke.tool === 'highlight') {
        page.drawRectangle({
          x: stroke.points[0].x - stroke.strokeWidth / 2,
          y: stroke.points[0].y - stroke.strokeWidth / 2,
          width: stroke.strokeWidth,
          height: stroke.strokeWidth,
          color: strokeColor,
          opacity: stroke.opacity,
        });
      } else {
        page.drawCircle({
          x: stroke.points[0].x,
          y: stroke.points[0].y,
          size: stroke.strokeWidth / 2,
          color: strokeColor,
          opacity: stroke.opacity,
        });
      }
      continue;
    }

    for (let i = 0; i < stroke.points.length - 1; i++) {
      const p1 = stroke.points[i];
      const p2 = stroke.points[i + 1];

      page.drawLine({
        start: { x: p1.x, y: p1.y },
        end: { x: p2.x, y: p2.y },
        thickness: stroke.strokeWidth,
        color: strokeColor,
        opacity: stroke.opacity,
        lineCap: capStyle,
      });
    }
  }

  return await pdfDoc.save();
}