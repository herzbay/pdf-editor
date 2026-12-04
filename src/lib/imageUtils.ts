export interface NormalizedImageResult {
  dataUrl: string;
  width: number;
  height: number;
}

export interface CropRatioBox {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
}

export interface OptimizedPdfImageResult {
  bytes: Uint8Array;
  format: 'png' | 'jpeg';
}

export function normalizeImageFileToPng(
  file: File,
  maxDimension = 1400
): Promise<NormalizedImageResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let targetWidth = img.naturalWidth;
        let targetHeight = img.naturalHeight;

        if (targetWidth > maxDimension || targetHeight > maxDimension) {
          const ratio = Math.min(
            maxDimension / targetWidth,
            maxDimension / targetHeight
          );
          targetWidth = Math.round(targetWidth * ratio);
          targetHeight = Math.round(targetHeight * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal membuat konteks kanvas 2D'));
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: targetWidth,
          height: targetHeight,
        });
      };
      img.onerror = () => reject(new Error('File gambar tidak valid'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.readAsDataURL(file);
  });
}

export function cropPngDataUrl(
  sourceDataUrl: string,
  crop: CropRatioBox
): Promise<NormalizedImageResult> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const sx = Math.max(0, Math.round(crop.x * img.naturalWidth));
      const sy = Math.max(0, Math.round(crop.y * img.naturalHeight));
      const sw = Math.max(10, Math.round(crop.width * img.naturalWidth));
      const sh = Math.max(10, Math.round(crop.height * img.naturalHeight));

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Gagal membuat konteks kanvas crop'));
        return;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      resolve({
        dataUrl: canvas.toDataURL('image/png'),
        width: sw,
        height: sh,
      });
    };
    img.onerror = () => reject(new Error('Gagal memuat gambar untuk crop'));
    img.src = sourceDataUrl;
  });
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64Data = dataUrl.split(',')[1] || '';
  const binaryString = atob(base64Data);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function optimizeDataUrlForPdfExport(
  sourceDataUrl: string,
  quality: 'compressed' | 'high'
): Promise<OptimizedPdfImageResult> {
  if (quality === 'high') {
    return Promise.resolve({
      bytes: dataUrlToUint8Array(sourceDataUrl),
      format: 'png',
    });
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 650; 
      let targetW = img.naturalWidth;
      let targetH = img.naturalHeight;

      if (targetW > maxDim || targetH > maxDim) {
        const scaleRatio = Math.min(maxDim / targetW, maxDim / targetH);
        targetW = Math.max(24, Math.round(targetW * scaleRatio));
        targetH = Math.max(24, Math.round(targetH * scaleRatio));
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          bytes: dataUrlToUint8Array(sourceDataUrl),
          format: 'png',
        });
        return;
      }

      ctx.drawImage(img, 0, 0, targetW, targetH);

      const pixelData = ctx.getImageData(0, 0, targetW, targetH).data;
      let hasTransparency = false;
      for (let i = 3; i < pixelData.length; i += 16) {
        if (pixelData[i] < 250) {
          hasTransparency = true;
          break;
        }
      }

      if (hasTransparency) {
        const optimizedPngUrl = canvas.toDataURL('image/png');
        resolve({
          bytes: dataUrlToUint8Array(optimizedPngUrl),
          format: 'png',
        });
      } else {
        const compressedJpegUrl = canvas.toDataURL('image/jpeg', 0.72);
        resolve({
          bytes: dataUrlToUint8Array(compressedJpegUrl),
          format: 'jpeg',
        });
      }
    };
    img.onerror = () => reject(new Error('Gagal mengompresi gambar untuk ekspor PDF'));
    img.src = sourceDataUrl;
  });
}