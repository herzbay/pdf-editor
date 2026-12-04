import {
  PDFDocument,
  rgb,
  StandardFonts,
  PDFFont,
  degrees,
  LineCapStyle,
} from 'pdf-lib';
import {
  DrawStroke,
  ImageOverlay,
  PdfExportQuality,
  ShapeOverlay,
  StampOverlay,
  TextItemOverlay,
} from '@/types/pdf';
import { optimizeDataUrlForPdfExport } from '@/lib/imageUtils';

export interface PageExportBundle {
  pageIndex: number;
  rotationOffset?: number;
  editedItems: TextItemOverlay[];
  drawings: DrawStroke[];
  images: ImageOverlay[];
  shapes: ShapeOverlay[];
  stamps: StampOverlay[];
}

export async function exportEditedPdf(
  originalArrayBuffer: ArrayBuffer,
  pageBundles: PageExportBundle[],
  exportQuality: PdfExportQuality = 'compressed'
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(originalArrayBuffer.slice(0), {
    ignoreEncryption: true,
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

  const pages = pdfDoc.getPages();

  for (const bundle of pageBundles) {
    const {
      pageIndex,
      rotationOffset = 0,
      editedItems,
      drawings,
      images,
      shapes,
      stamps,
    } = bundle;

    const page = pages[pageIndex];
    if (!page) continue;

    // 1. Terapkan rotasi halaman jika ada
    if (rotationOffset % 360 !== 0) {
      const currentAngle = page.getRotation().angle;
      page.setRotation(degrees((currentAngle + rotationOffset) % 360));
    }

    // 2. Proses kotak Whiteout terlebih dahulu agar menutup teks lama di bawahnya
    for (const shape of shapes) {
      if (shape.type !== 'whiteout') continue;
      const minX = Math.min(shape.startPdf.x, shape.endPdf.x);
      const minY = Math.min(shape.startPdf.y, shape.endPdf.y);
      const width = Math.abs(shape.endPdf.x - shape.startPdf.x);
      const height = Math.abs(shape.endPdf.y - shape.startPdf.y);
      if (width < 1 || height < 1) continue;

      page.drawRectangle({
        x: minX,
        y: minY,
        width,
        height,
        color: rgb(1, 1, 1),
      });
    }

    // 3. Proses edit teks & tambah teks
    const modifiedItems = editedItems.filter((item) => item.isEdited);

    for (const item of modifiedItems) {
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

    // 4. Gambar bentuk dasar (Kotak, Lingkaran, Garis, Panah, Centang, Silang)
    for (const shape of shapes) {
      if (shape.type === 'whiteout') continue;
      const color = rgb(shape.color.r, shape.color.g, shape.color.b);
      const minX = Math.min(shape.startPdf.x, shape.endPdf.x);
      const minY = Math.min(shape.startPdf.y, shape.endPdf.y);
      const maxX = Math.max(shape.startPdf.x, shape.endPdf.x);
      const maxY = Math.max(shape.startPdf.y, shape.endPdf.y);
      const width = maxX - minX;
      const height = maxY - minY;

      if (shape.type === 'rect') {
        page.drawRectangle({
          x: minX,
          y: minY,
          width,
          height,
          borderColor: color,
          borderWidth: shape.strokeWidth,
        });
      } else if (shape.type === 'circle') {
        page.drawEllipse({
          x: minX + width / 2,
          y: minY + height / 2,
          xScale: width / 2,
          yScale: height / 2,
          borderColor: color,
          borderWidth: shape.strokeWidth,
        });
      } else if (shape.type === 'line') {
        page.drawLine({
          start: { x: shape.startPdf.x, y: shape.startPdf.y },
          end: { x: shape.endPdf.x, y: shape.endPdf.y },
          thickness: shape.strokeWidth,
          color,
          lineCap: LineCapStyle.Round,
        });
      } else if (shape.type === 'arrow') {
        const dx = shape.endPdf.x - shape.startPdf.x;
        const dy = shape.endPdf.y - shape.startPdf.y;
        const angle = Math.atan2(dy, dx);
        const headLength = Math.max(10, shape.strokeWidth * 3.5);
        const headAngle = Math.PI / 6;

        page.drawLine({
          start: { x: shape.startPdf.x, y: shape.startPdf.y },
          end: { x: shape.endPdf.x, y: shape.endPdf.y },
          thickness: shape.strokeWidth,
          color,
          lineCap: LineCapStyle.Round,
        });

        page.drawLine({
          start: { x: shape.endPdf.x, y: shape.endPdf.y },
          end: {
            x: shape.endPdf.x - headLength * Math.cos(angle - headAngle),
            y: shape.endPdf.y - headLength * Math.sin(angle - headAngle),
          },
          thickness: shape.strokeWidth,
          color,
          lineCap: LineCapStyle.Round,
        });

        page.drawLine({
          start: { x: shape.endPdf.x, y: shape.endPdf.y },
          end: {
            x: shape.endPdf.x - headLength * Math.cos(angle + headAngle),
            y: shape.endPdf.y - headLength * Math.sin(angle + headAngle),
          },
          thickness: shape.strokeWidth,
          color,
          lineCap: LineCapStyle.Round,
        });
      } else if (shape.type === 'check') {
        const p1 = { x: minX + width * 0.18, y: minY + height * 0.48 };
        const p2 = { x: minX + width * 0.42, y: minY + height * 0.22 };
        const p3 = { x: minX + width * 0.85, y: minY + height * 0.82 };

        page.drawLine({
          start: p1,
          end: p2,
          thickness: shape.strokeWidth,
          color,
          lineCap: LineCapStyle.Round,
        });
        page.drawLine({
          start: p2,
          end: p3,
          thickness: shape.strokeWidth,
          color,
          lineCap: LineCapStyle.Round,
        });
      } else if (shape.type === 'cross') {
        const padX = width * 0.2;
        const padY = height * 0.2;

        page.drawLine({
          start: { x: minX + padX, y: maxY - padY },
          end: { x: maxX - padX, y: minY + padY },
          thickness: shape.strokeWidth,
          color,
          lineCap: LineCapStyle.Round,
        });
        page.drawLine({
          start: { x: maxX - padX, y: maxY - padY },
          end: { x: minX + padX, y: minY + padY },
          thickness: shape.strokeWidth,
          color,
          lineCap: LineCapStyle.Round,
        });
      }
    }

    // 5. Tanamkan gambar & tanda tangan ke halaman PDF
    for (const imgItem of images) {
      if (!imgItem.dataUrl) continue;

      const optimized = await optimizeDataUrlForPdfExport(
        imgItem.dataUrl,
        exportQuality
      );

      const embeddedImage =
        optimized.format === 'jpeg'
          ? await pdfDoc.embedJpg(optimized.bytes)
          : await pdfDoc.embedPng(optimized.bytes);

      page.drawImage(embeddedImage, {
        x: imgItem.pdfRect.x,
        y: imgItem.pdfRect.y,
        width: imgItem.pdfRect.width,
        height: imgItem.pdfRect.height,
      });
    }

    // 6. Gambar seluruh coretan (Pen & Highlight Stabilo) ke halaman PDF
    for (const stroke of drawings) {
      if (stroke.points.length === 0) continue;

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

    // 7. Gambar Watermark Teks & Stempel Dokumen
    const stampFont = fonts['sans-bold'];
    for (const stamp of stamps) {
      if (!stamp.text.trim()) continue;

      const mainText = stamp.text.toUpperCase();
      const textWidth = stampFont.widthOfTextAtSize(mainText, stamp.fontSize);
      const subSize = Math.max(10, Math.round(stamp.fontSize * 0.28));
      const subTextUpper = stamp.subtext ? stamp.subtext.toUpperCase() : '';
      const subWidth = subTextUpper
        ? stampFont.widthOfTextAtSize(subTextUpper, subSize)
        : 0;

      const contentWidth = Math.max(textWidth, subWidth);
      const padX = 14;
      const padY = 8;
      const boxWidth = contentWidth + padX * 2;
      const boxHeight =
        stamp.fontSize + (subTextUpper ? subSize + 4 : 0) + padY * 2;

      const pdfAngleRad = (-stamp.rotationDeg * Math.PI) / 180;
      const cosA = Math.cos(pdfAngleRad);
      const sinA = Math.sin(pdfAngleRad);
      const stampColor = rgb(stamp.color.r, stamp.color.g, stamp.color.b);

      const rotateOffset = (dx: number, dy: number) => ({
        x: stamp.centerPdf.x + dx * cosA - dy * sinA,
        y: stamp.centerPdf.y + dx * sinA + dy * cosA,
      });

      if (stamp.hasBorder) {
        const origin = rotateOffset(-boxWidth / 2, -boxHeight / 2);
        page.drawRectangle({
          x: origin.x,
          y: origin.y,
          width: boxWidth,
          height: boxHeight,
          borderColor: stampColor,
          borderWidth: Math.max(2, stamp.fontSize * 0.06),
          borderOpacity: stamp.opacity,
          rotate: degrees(-stamp.rotationDeg),
        });
      }

      const mainOffsetY = subTextUpper
        ? subSize * 0.5 - stamp.fontSize * 0.35
        : -stamp.fontSize * 0.35;
      const mainPos = rotateOffset(-textWidth / 2, mainOffsetY);

      page.drawText(mainText, {
        x: mainPos.x,
        y: mainPos.y,
        size: stamp.fontSize,
        font: stampFont,
        color: stampColor,
        opacity: stamp.opacity,
        rotate: degrees(-stamp.rotationDeg),
      });

      if (subTextUpper) {
        const subPos = rotateOffset(-subWidth / 2, -boxHeight / 2 + padY);
        page.drawText(subTextUpper, {
          x: subPos.x,
          y: subPos.y,
          size: subSize,
          font: stampFont,
          color: stampColor,
          opacity: stamp.opacity,
          rotate: degrees(-stamp.rotationDeg),
        });
      }
    }
  }

  return await pdfDoc.save({
    useObjectStreams: exportQuality === 'compressed',
  });
}