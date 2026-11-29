// Mengelola dokumen offscreen (tempat jsPDF + canvas berjalan,
// karena service worker tidak punya DOM).

const OFFSCREEN_PATH = "offscreen/offscreen.html";

async function isOpen() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_PATH)],
  });
  return contexts.length > 0;
}

let opening = null;

/** Pastikan dokumen offscreen sudah siap; aman dipanggil bersamaan. */
export function ensureOffscreen() {
  if (!opening) {
    opening = (async () => {
      if (await isOpen()) return;
      await chrome.offscreen.createDocument({
        url: OFFSCREEN_PATH,
        reasons: ["DOM_PARSER", "BLOBS"],
        justification: "Menggabungkan gambar chapter menjadi PDF dengan jsPDF.",
      });
    })().catch((e) => {
      opening = null; // biar percobaan berikutnya bisa mencoba lagi
      throw e;
    });
  }
  return opening.then(() => {
    opening = null;
  });
}

export function closeOffscreen() {
  chrome.offscreen.closeDocument().catch(() => {});
}
