// Util kecil yang dipakai popup maupun service worker.

/** Bersihkan judul jadi nama file yang aman di Windows/macOS/Linux. */
export function sanitizeFilename(name, fallback = "chapter") {
  const clean = (name || "")
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 110);
  return clean || fallback;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Blob → dataURL.
 * FileReader dipakai kalau tersedia; sebagian konteks (service worker) tidak
 * punya FileReader, jadi ada fallback lewat arrayBuffer + base64 manual.
 */
export async function blobToDataUrl(blob) {
  if (typeof FileReader !== "undefined") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Gagal membaca data"));
      reader.readAsDataURL(blob);
    });
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  const type = blob.type || "application/octet-stream";
  return `data:${type};base64,${btoa(binary)}`;
}
