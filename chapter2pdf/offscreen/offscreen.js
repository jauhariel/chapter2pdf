// Offscreen document: jembatan pesan ke service worker.
// Logika pembuatan PDF ada di pdf-builder.js.

import { renderPdf } from "./pdf-builder.js";

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type !== "RENDER_PDF") return;

  (async () => {
    try {
      const { dataUrl, sizeBytes } = await renderPdf(msg.images, msg.quality);
      chrome.runtime.sendMessage({ type: "PDF_READY", ok: true, dataUrl, sizeBytes });
    } catch (e) {
      chrome.runtime.sendMessage({
        type: "PDF_READY",
        ok: false,
        error: String((e && e.message) || e),
      });
    }
  })();
});
