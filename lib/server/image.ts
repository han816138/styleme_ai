import "server-only";
import sharp from "sharp";
import { ApiError } from "./errors";

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const MAX_PIXELS = 20_000_000;
const MIN_EDGE = 128;
const MAX_EDGE = 1600;

// 不讓 libvips 在記憶體或磁碟保留使用者照片。
sharp.cache(false);

function sniff(b: Buffer): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

// libvips 只讀 APNG 的第一格且不回報頁數，所以自行檢查 IDAT 之前的 acTL 區塊。
function isAnimatedPng(b: Buffer): boolean {
  const control = b.indexOf("acTL");
  return control !== -1 && control < b.indexOf("IDAT");
}

/** 驗證並重新編碼成不含 metadata 的 JPEG；任何不合規都丟 ApiError。 */
export async function normalizePhoto(photo: File): Promise<Buffer> {
  if (photo.size > MAX_PHOTO_BYTES) throw new ApiError("PAYLOAD_TOO_LARGE");
  const input = Buffer.from(await photo.arrayBuffer());
  const type = sniff(input);
  if (!type || type !== photo.type) throw new ApiError("UNSUPPORTED_IMAGE");

  try {
    const image = sharp(input, { limitInputPixels: MAX_PIXELS });
    const { width, height, pages = 1 } = await image.metadata();
    if (width * height > MAX_PIXELS) throw new ApiError("PAYLOAD_TOO_LARGE");
    if (pages > 1 || (type === "image/png" && isAnimatedPng(input))) throw new ApiError("UNSUPPORTED_IMAGE");
    if (Math.min(width, height) < MIN_EDGE) throw new ApiError("INVALID_IMAGE");
    return await image
      .autoOrient()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.message.includes("exceeds pixel limit")) throw new ApiError("PAYLOAD_TOO_LARGE");
    throw new ApiError("INVALID_IMAGE");
  }
}
