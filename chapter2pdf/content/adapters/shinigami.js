// Adapter: Shinigami (shinigami.to, *.shinigami.mx, shinigami.gg).
//
// Situs ini adalah SPA React — HTML-nya cuma <div id="root"> kosong, jadi
// scan DOM tidak bisa diandalkan. Untungnya ada REST API publik:
//
//   GET https://api.shinigami.io/v1/chapter/detail/{chapterId}
//   → { data: {
//         base_url: "https://cdn.shinigami.gg",
//         chapter: {
//           path: "/chapter/manga_<uuid>/chapter_<uuid>/",
//           data: ["page-0001-00-xxxx.jpg", ...],   // urut = urutan halaman
//           dims: [[800,600], ...]                   // [lebar, tinggi] per halaman
//         }
//       } }
//
// URL gambar = base_url + chapter.path + chapter.data[i]
//
// Catatan:
//  - API mengirim header `access-control-allow-origin: *`, jadi fetch dari
//    content script (konteks halaman) berhasil tanpa perlu service worker.
//  - CDN (cdn.shinigami.gg) TIDAK memerlukan Referer.
//  - Chapter ID diambil dari path halaman: /chapter/<uuid>.
//  - Halaman pertama biasanya halaman kredit grup scanlation (800x600) dan
//    tetap diikutkan karena itu bagian resmi chapter.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  const API_BASE = "https://api.shinigami.io/v1";
  const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

  /** Ambil chapter ID dari URL halaman. */
  function chapterIdFromUrl(url) {
    // bentuk resmi: /chapter/<uuid>
    const m = /\/chapter\/([^/?#]+)/i.exec(url.pathname);
    if (m) {
      const id = UUID_RE.exec(m[1]);
      if (id) return id[0];
    }
    // cadangan: UUID apa pun di URL (mis. ?chapterId=...)
    const any = UUID_RE.exec(url.pathname + url.search);
    return any ? any[0] : null;
  }

  /** Ambil nama file dari entri chapter.data yang mungkin string atau objek. */
  function pageName(entry) {
    if (typeof entry === "string") return entry;
    if (entry && typeof entry === "object") {
      return entry.path || entry.name || entry.file || entry.url || null;
    }
    return null;
  }

  async function fetchDetail(chapterId) {
    const resp = await fetch(`${API_BASE}/chapter/detail/${chapterId}`, {
      headers: { Accept: "application/json" },
    });
    if (!resp.ok) throw new Error(`API chapter detail: HTTP ${resp.status}`);

    const json = await resp.json();
    if (json.retcode !== 0 || !json.data) {
      throw new Error(json.message || "API chapter detail menolak permintaan");
    }
    return json.data;
  }

  G.register({
    id: "shinigami",
    label: "Shinigami",
    // URL didapat dari API, jadi tidak perlu scroll untuk lazy-load.
    autoScroll: false,

    match(url) {
      return /(^|\.)shinigami\.(to|gg|mx|io)$/i.test(url.hostname);
    },

    /** Hanya halaman /chapter/<uuid> yang bisa diproses. */
    isChapterPage(url) {
      return !!chapterIdFromUrl(url);
    },

    async collect() {
      const chapterId = chapterIdFromUrl(new URL(location.href));
      if (!chapterId) {
        throw new Error("Chapter ID tidak ditemukan di URL (buka halaman /chapter/...)");
      }

      const detail = await fetchDetail(chapterId);
      const ch = detail.chapter || {};
      // base_url = kualitas penuh; base_url_low cadangan untuk chapter tertentu.
      const base = detail.base_url || detail.base_url_low;
      const dir = ch.path || "";
      const pages = Array.isArray(ch.data) ? ch.data : [];
      const expected = pages.length;

      if (!base || !pages.length) {
        throw new Error("Data halaman chapter kosong");
      }

      const urls = h.clean(
        pages
          .map((entry) => {
            const name = pageName(entry);
            if (!name) return null;
            // sebagian API mengirim path absolut
            if (/^https?:/i.test(name)) return name;
            return `${base}${dir}${name}`;
          })
          .filter(Boolean)
      );

      return {
        urls,
        method: `API chapter detail (${urls.length}/${expected} halaman)`,
        expected,
        chapterNumber: detail.chapter_number,
      };
    },
  });
})();
