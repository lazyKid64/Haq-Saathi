/**
 * Shrinks a phone photo (often 4000 px, 3–8 MB) to a sharp-enough JPEG for a
 * printed A4 page (~1400 px on the long side, usually 150–400 kB). Done on the
 * device so little data is sent. EXIF (incl. GPS location) is dropped by the
 * canvas re-encode.
 */
export const MAX_SIDE = 1400;
const QUALITY = 0.82;
/** Matches the server's limit for one image (base64 characters). */
export const MAX_DATA_URL = 1_900_000;

async function decode(
  file: Blob,
): Promise<{ src: CanvasImageSource; w: number; h: number; done: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { src: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close() };
    } catch {
      /* fall back to <img> (e.g. HEIC on Safari) */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return {
      src: img,
      w: img.naturalWidth,
      h: img.naturalHeight,
      done: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

/** Returns a data:image/jpeg URL, or throws if the file isn't a readable image. */
export async function photoToJpeg(file: Blob, maxSide = MAX_SIDE): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('not an image');
  const img = await decode(file);
  try {
    const scale = Math.min(1, maxSide / Math.max(img.w, img.h));
    const w = Math.max(1, Math.round(img.w * scale));
    const h = Math.max(1, Math.round(img.h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.fillStyle = '#fff'; // transparent PNGs → white paper, not black
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img.src, 0, 0, w, h);
    let url = canvas.toDataURL('image/jpeg', QUALITY);
    if (url.length > MAX_DATA_URL) url = canvas.toDataURL('image/jpeg', 0.6);
    if (url.length > MAX_DATA_URL || !url.startsWith('data:image/jpeg'))
      throw new Error('too large');
    return url;
  } finally {
    img.done();
  }
}
