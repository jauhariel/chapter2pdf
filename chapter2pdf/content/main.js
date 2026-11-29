// Content script entry point: menerima pesan dari popup.
//
// Pesan yang didukung:
//   PING             → cek content script hidup
//   SITE_INFO        → adapter mana yang dipakai + labelnya
//   SCAN_IMAGES      → { autoScroll, naturalOrder } → daftar URL gambar
//   FETCH_IMAGE_PAGE → fetch gambar di konteks halaman (cookie + referer asli)
//
// CATATAN: file content script di-inject lewat chrome.scripting.executeScript,
// yang menjalankannya sebagai CLASSIC script (bukan ES module). Karena itu
// tidak boleh memakai `import`/`export` di sini maupun di adapter.

(() => {
  if (window.__Chapter2PdfMain) return;
  window.__Chapter2PdfMain = true;

  const G = window.__Chapter2Pdf;
  if (!G) {
    console.error("[Chapter2Pdf] registry belum dimuat — urutan CONTENT_FILES salah.");
    return;
  }
  const { helpers: h } = G;

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Gagal membaca data gambar"));
      reader.readAsDataURL(blob);
    });
  }

  async function scan({ autoScroll, naturalOrder }) {
    const candidates = G.matching();
    if (!candidates.length) throw new Error("Tidak ada adapter yang cocok untuk halaman ini");

    // Adapter khusus dicoba lebih dulu; kalau error / tidak dapat gambar,
    // lanjut ke adapter berikutnya (generic selalu terakhir).
    let adapter = null;
    let result = null;
    let urls = [];
    let firstError = null; // error dari adapter paling spesifik, untuk dilaporkan

    for (const candidate of candidates) {
      const needsDom = candidate.autoScroll !== false;
      try {
        // Adapter berbasis DOM perlu scroll + waktu muat gambar.
        // Adapter berbasis API (autoScroll: false) tidak perlu — hemat waktu.
        if (needsDom) {
          if (autoScroll) await h.scrollToBottom();
          await new Promise((r) => setTimeout(r, 700));
          await h.waitImages(8000);
        }

        let res = await candidate.collect();
        let found = h.clean(res.urls);

        // Sebagian situs butuh putaran scroll lagi (infinite scroll).
        if (!found.length && needsDom && !autoScroll) {
          await h.scrollToBottom();
          await h.waitImages(8000);
          res = await candidate.collect();
          found = h.clean(res.urls);
        }

        if (found.length) {
          adapter = candidate;
          result = res;
          urls = found;
          break;
        }
      } catch (e) {
        if (!firstError) firstError = e;
      }
    }

    if (!adapter) {
      throw firstError || new Error("Tidak ada gambar yang ditemukan di halaman ini");
    }

    if (naturalOrder && urls.length) {
      urls = h.sortByDomPosition(urls);
    }

    // Fallback per halaman (opsional): adapter boleh mengembalikan objek
    // { url: [cadangan, ...] }. Dipakai kalau host utama mati — kasus umum di
    // situs yang memakai banyak domain mirror. Disimpan sebagai map, bukan
    // array sejajar, supaya tetap konsisten setelah h.clean() membuang item.
    let fallbacks = {};
    if (result.fallbacksByUrl && typeof result.fallbacksByUrl === "object") {
      for (const u of urls) {
        const list = result.fallbacksByUrl[u];
        if (Array.isArray(list) && list.length) fallbacks[u] = list;
      }
    }

    return {
      urls,
      fallbacks,
      method: result.method || "adapter",
      site: adapter.id,
      siteLabel: adapter.label,
      expected: result.expected || 0,
    };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === "PING") {
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === "SITE_INFO") {
      const adapter = G.find();
      // Adapter boleh memberi tahu apakah halaman ini halaman chapter
      // (mis. Shinigami butuh /chapter/<uuid>, bukan /series/<uuid>).
      let isChapterPage = true;
      if (adapter && typeof adapter.isChapterPage === "function") {
        try {
          isChapterPage = adapter.isChapterPage(new URL(location.href));
        } catch {
          isChapterPage = true;
        }
      }
      sendResponse({
        ok: true,
        site: adapter ? adapter.id : null,
        siteLabel: adapter ? adapter.label : null,
        isChapterPage,
        adapters: G.list(),
      });
      return;
    }

    if (msg.type === "SCAN_IMAGES") {
      (async () => {
        try {
          sendResponse({ ok: true, ...(await scan(msg)) });
        } catch (e) {
          sendResponse({ ok: false, error: String((e && e.message) || e) });
        }
      })();
      return true; // respons async
    }

    // Fetch di konteks halaman: referer halaman + cookie + cache browser ikut terkirim.
    if (msg.type === "FETCH_IMAGE_PAGE") {
      (async () => {
        try {
          const resp = await fetch(msg.url, {
            credentials: "include",
            headers: { Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8" },
          });
          if (!resp.ok) throw new Error("HTTP " + resp.status);
          const blob = await resp.blob();
          if (!blob.type.startsWith("image/") && blob.size < 1000) {
            throw new Error("Respons bukan gambar");
          }
          sendResponse({ ok: true, dataUrl: await blobToDataUrl(blob) });
        } catch (e) {
          sendResponse({ ok: false, error: String((e && e.message) || e) });
        }
      })();
      return true;
    }
  });
})();
