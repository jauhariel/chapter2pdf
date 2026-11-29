// Service worker: routing pesan, fetch gambar dengan header Referer, dan orkestrasi PDF.

import { fetchWithReferer } from "./referer-fetch.js";
import { ensureOffscreen, closeOffscreen } from "./offscreen-host.js";
import { sanitizeFilename, blobToDataUrl } from "../shared/util.js";

// ---------- Orkestrasi PDF ----------
async function buildPdf({ images, title, quality }) {
  await ensureOffscreen();

  const result = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Timeout membuat PDF")), 180000);
    const handler = (response) => {
      if (!response || response.type !== "PDF_READY") return;
      chrome.runtime.onMessage.removeListener(handler);
      clearTimeout(timeout);
      if (response.ok) resolve(response);
      else reject(new Error(response.error || "Gagal render PDF"));
    };
    chrome.runtime.onMessage.addListener(handler);
    chrome.runtime
      .sendMessage({ type: "RENDER_PDF", images, title, quality })
      .catch((e) => {
        clearTimeout(timeout);
        reject(e);
      });
  });

  const filename = sanitizeFilename(title) + ".pdf";
  const downloadId = await chrome.downloads.download({
    url: result.dataUrl,
    filename,
    saveAs: false,
  });
  return { filename, downloadId, sizeBytes: result.sizeBytes };
}

// ---------- Message routing ----------
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "FETCH_IMAGE") {
    (async () => {
      try {
        const blob = await fetchWithReferer(msg.url, msg.pageUrl);
        sendResponse({ ok: true, dataUrl: await blobToDataUrl(blob) });
      } catch (e) {
        sendResponse({ ok: false, error: String((e && e.message) || e) });
      }
    })();
    return true;
  }

  if (msg.type === "BUILD_PDF") {
    (async () => {
      try {
        const out = await buildPdf(msg);
        sendResponse({ ok: true, ...out });
      } catch (e) {
        sendResponse({ ok: false, error: String((e && e.message) || e) });
      } finally {
        // offscreen ditutup setelah selesai supaya tidak menahan memori
        closeOffscreen();
      }
    })();
    return true;
  }
});
