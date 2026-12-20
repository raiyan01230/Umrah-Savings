/**
 * Storage and Image Helper Utilities
 * Provides safe localStorage operations and HTML5 Canvas center-square crop + compression
 * (both Data URL and binary Blob) so profile avatars are crisp, tiny (< 25KB), and never
 * exceed browser storage quotas or break Supabase Auth JWT metadata limits.
 */

export function isValidHttpUrl(value?: string | null): boolean {
  if (!value) return false;
  try {
    const u = new URL(value.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function isDataImageUrl(value?: string | null): boolean {
  return Boolean(value && value.startsWith("data:image/"));
}

function loadImageElement(srcUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (isValidHttpUrl(srcUrl)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = srcUrl;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve((e.target?.result as string) || "");
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

function renderCroppedSquareCanvas(
  img: HTMLImageElement,
  size: number = 256
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Fill with white background so transparent PNGs never turn black in JPEG
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);

  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  const side = Math.min(naturalW, naturalH);
  const sx = Math.max(0, (naturalW - side) / 2);
  const sy = Math.max(0, (naturalH - side) / 2);

  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas;
}

export async function compressImage(
  fileOrDataUrl: File | string,
  maxWidth: number = 256,
  _maxHeight: number = 256,
  quality: number = 0.78
): Promise<string> {
  try {
    const rawUrl =
      fileOrDataUrl instanceof File
        ? await readFileAsDataUrl(fileOrDataUrl)
        : fileOrDataUrl;
    if (!rawUrl) return "";

    const img = await loadImageElement(rawUrl);
    const canvas = renderCroppedSquareCanvas(img, maxWidth);
    return canvas.toDataURL("image/jpeg", quality);
  } catch (err) {
    console.warn("Image compression failed:", err);
    if (typeof fileOrDataUrl === "string" && isDataImageUrl(fileOrDataUrl)) {
      return fileOrDataUrl;
    }
    return "";
  }
}

export async function compressImageToBlob(
  fileOrDataUrl: File | string,
  size: number = 256,
  quality: number = 0.8
): Promise<Blob | null> {
  try {
    const rawUrl =
      fileOrDataUrl instanceof File
        ? await readFileAsDataUrl(fileOrDataUrl)
        : fileOrDataUrl;
    if (!rawUrl) return null;

    const img = await loadImageElement(rawUrl);
    const canvas = renderCroppedSquareCanvas(img, size);
    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
    });
  } catch (err) {
    console.warn("Image blob conversion failed:", err);
    return null;
  }
}

export function safeSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn(`localStorage setItem failed for key "${key}":`, e);
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (
          k &&
          k !== key &&
          (k.includes("temp") || k.includes("guest") || k.endsWith("_cache"))
        ) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(key, value);
      return true;
    } catch (err) {
      console.error(`Quota recovery failed for key "${key}":`, err);
      return false;
    }
  }
}

export function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    console.warn(`localStorage getItem failed for key "${key}":`, e);
    return null;
  }
}

export function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.warn(`localStorage removeItem failed for key "${key}":`, e);
  }
}
