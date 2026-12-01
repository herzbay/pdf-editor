export async function normalizeImageFileToPng(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal membuat konteks canvas'));
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
      };
      img.onerror = () => reject(new Error('File gambar tidak valid'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.readAsDataURL(file);
  });
}

export interface CropRatioBox {
  x: number; 
  y: number; 
  width: number; 
  height: number; 
}

export async function cropPngDataUrl(
  sourceDataUrl: string,
  crop: CropRatioBox
): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const sx = Math.round(crop.x * img.naturalWidth);
      const sy = Math.round(crop.y * img.naturalHeight);
      const sWidth = Math.max(10, Math.round(crop.width * img.naturalWidth));
      const sHeight = Math.max(10, Math.round(crop.height * img.naturalHeight));

      const canvas = document.createElement('canvas');
      canvas.width = sWidth;
      canvas.height = sHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Gagal membuat konteks canvas'));
        return;
      }

      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, sWidth, sHeight);
      resolve({
        dataUrl: canvas.toDataURL('image/png'),
        width: sWidth,
        height: sHeight,
      });
    };
    img.onerror = () => reject(new Error('Gagal memuat gambar untuk crop'));
    img.src = sourceDataUrl;
  });
}