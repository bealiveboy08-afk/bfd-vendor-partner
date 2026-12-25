const MAX_INPUT_BYTES = 12 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);
const MAX_DATA_URL_LENGTH = 195_000;
const MAX_CLOUD_URL_LENGTH = 300;
const CLOUDINARY_TIMEOUT_MS = 15_000;

export const CLOUDINARY_CLOUD_NAME = 'jj9rvbng';
export const CLOUDINARY_UPLOAD_PRESET = 'rbssgio2';
const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

export function isValidImageSrc(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('https://')) return true;
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/assets/')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return true;
  return false;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Selected image could not be read. Try a valid JPG, PNG, or WebP file.'));
    };
    img.src = objectUrl;
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header?.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64$/);
  const mime = mimeMatch?.[1] || 'image/jpeg';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Compresses a local image file into a Firestore-safe base64 JPEG/WebP data URL (< 195 KB)
 * used both to keep uploads tiny/fast on Cloudinary and as an automatic offline fallback.
 */
export async function compressImageFileToDataUrl(
  file: File,
  mode: 'photo' | 'qr' = 'photo'
): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Only JPG, PNG, WebP, or GIF image files are allowed (no SVG).');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Image file is too large (max 12 MB).');
  }

  const img = await loadImageFromFile(file);
  const startMaxDim = mode === 'qr' ? 680 : 640;
  const attempts: Array<{ maxDim: number; quality: number; mime: 'image/jpeg' | 'image/webp' }> =
    mode === 'qr'
      ? [
          { maxDim: startMaxDim, quality: 0.9, mime: 'image/webp' },
          { maxDim: 600, quality: 0.85, mime: 'image/jpeg' },
          { maxDim: 520, quality: 0.8, mime: 'image/jpeg' },
          { maxDim: 440, quality: 0.72, mime: 'image/jpeg' },
          { maxDim: 380, quality: 0.65, mime: 'image/jpeg' },
        ]
      : [
          { maxDim: startMaxDim, quality: 0.8, mime: 'image/jpeg' },
          { maxDim: 560, quality: 0.74, mime: 'image/jpeg' },
          { maxDim: 480, quality: 0.68, mime: 'image/jpeg' },
          { maxDim: 400, quality: 0.62, mime: 'image/jpeg' },
          { maxDim: 340, quality: 0.56, mime: 'image/jpeg' },
        ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image compression.');
  }

  for (const step of attempts) {
    const scale = Math.min(1, step.maxDim / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || step.maxDim) * scale));
    const targetH = Math.max(1, Math.round((img.height || step.maxDim) * scale));
    canvas.width = targetW;
    canvas.height = targetH;
    // White background so transparent QR PNGs remain crisp and scannable
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL(step.mime, step.quality);
    if (
      dataUrl.length <= MAX_DATA_URL_LENGTH &&
      /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)
    ) {
      return dataUrl;
    }
  }

  throw new Error('Image is still too detailed after compression. Please pick a smaller image.');
}

/**
 * Compresses the image locally and uploads it to Cloudinary (unsigned preset, no secret).
 * Returns the short HTTPS Cloudinary URL so Firestore stays tiny & fast.
 * Falls back cleanly to the compressed Base64 data URL if Cloudinary is unreachable.
 */
export async function uploadImageToCloudinary(
  file: File,
  mode: 'photo' | 'qr' = 'photo',
  folder = 'bfd/uploads'
): Promise<string> {
  const compressedDataUrl = await compressImageFileToDataUrl(file, mode);
  const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '').slice(0, 60) || 'bfd/uploads';

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CLOUDINARY_TIMEOUT_MS);

  try {
    const blob = dataUrlToBlob(compressedDataUrl);
    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const formData = new FormData();
    formData.append('file', blob, `${mode}.${ext}`);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', safeFolder);

    const res = await fetch(CLOUDINARY_UPLOAD_URL, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Cloudinary upload failed (${res.status})`);
    }

    const payload = (await res.json()) as { secure_url?: unknown };
    const secureUrl = typeof payload.secure_url === 'string' ? payload.secure_url.trim() : '';
    if (
      secureUrl.startsWith(`https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/`) &&
      secureUrl.length <= MAX_CLOUD_URL_LENGTH
    ) {
      return secureUrl;
    }

    throw new Error('Unexpected Cloudinary image URL.');
  } catch (err) {
    console.warn('Cloudinary upload fallback to compressed image:', err);
    return compressedDataUrl;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

