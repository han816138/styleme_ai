export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const MAX_SOURCE_PIXELS = 80_000_000;
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;
const MAX_EDGE = 1600;
const MIN_EDGE = 128;
const SUGGESTED_EDGE = 360;

export interface ClientPhoto {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  lowResolution: boolean;
}

/** 訊息可直接顯示給使用者。 */
export class PhotoError extends Error {}

/** 在瀏覽器內重新編碼成 JPEG：修正方向、縮到 1600px、去除 EXIF／GPS。原檔不會送出。 */
export async function normalizeImage(file: File): Promise<ClientPhoto> {
  if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) {
    throw new PhotoError("此格式目前不支援，請在相簿轉存 JPG 或用相機相容格式重新拍照。");
  }
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new PhotoError("目前支援 JPG、PNG、WebP；請重新選擇照片。");
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new PhotoError("照片檔案超過 10 MB，請選擇較小的圖片。");
  }

  const sourceUrl = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  try {
    const image = await loadImage(sourceUrl);
    const { naturalWidth: w, naturalHeight: h } = image;
    if (w * h > MAX_SOURCE_PIXELS) throw new PhotoError("照片畫素過大，請選擇較小的圖片。");
    const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    if (Math.min(canvas.width, canvas.height) < MIN_EDGE) {
      throw new PhotoError("照片太小，看不清楚衣物。請換一張較大的照片。");
    }

    const context = canvas.getContext("2d");
    if (!context) throw new PhotoError("這台裝置的記憶體不足，請關閉其他分頁後再試。");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await encode(canvas);
    return {
      blob,
      url: URL.createObjectURL(blob),
      width: canvas.width,
      height: canvas.height,
      lowResolution: Math.min(w, h) < SUGGESTED_EDGE,
    };
  } finally {
    URL.revokeObjectURL(sourceUrl);
    canvas.width = canvas.height = 0; // iOS Safari 要歸零才會立即釋放畫布記憶體
  }
}

// 用 <img> 而不是 createImageBitmap：完整解碼前就能知道尺寸，且會自動套用 EXIF 方向。
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new PhotoError("這張照片無法讀取，檔案可能已損壞。請換一張。"));
    image.src = url;
  });
}

async function encode(canvas: HTMLCanvasElement): Promise<Blob> {
  for (const quality of [0.88, 0.8, 0.72, 0.65]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob) throw new PhotoError("這台裝置無法處理這張照片，請換一張較小的圖片。");
    if (blob.size <= MAX_OUTPUT_BYTES) return blob;
  }
  throw new PhotoError("照片壓縮後仍然過大，請選擇較小的圖片。");
}
