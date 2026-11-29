// Adapter: Kiryuu (kiryuu.io dan mirror readernya).
//
// Dua domain berbeda peran:
//   kiryuu.io      → halaman GERBANG (pemilih domain/app), bukan reader
//   v7.kiryuu.to   → reader sungguhan (angka versi "v7" bisa berubah)
//
// Struktur halaman chapter (WordPress + HTMX):
//
//   <section data-image-data="1" oncontextmenu="return false;">
//     <img src="https://cdn.kiryuu.io/kuma/eleceed/chapter-102/1.jpg">
//     <img src="https://cdn.kiryuu.io/kuma/eleceed/chapter-102/2.jpg">
//     ...
//   </section>
//
// Ciri khas:
//  - Semua gambar halaman berada di satu wadah `[data-image-data]`. Itu
//    pembeda paling andal: iklan, logo, dan gif promosi ada DI LUAR wadah.
//  - Nomor halaman ada di nama file: `1.jpg`, `2.jpg`, … berurutan.
//  - Gambar TIDAK memakai lazy-load atribut; semuanya sudah ada di HTML.
//  - CDN `cdn.kiryuu.io` tidak mewajibkan Referer (diuji: 200 tanpa Referer).
//  - URL chapter: /manga/<judul>/chapter-<nomor>.<id>/  (id numerik di akhir)

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  // Domain kiryuu yang dikenal. Angka versi (v7) bisa berubah, jadi pakai
  // pola host, bukan daftar tetap.
  const HOST_RE = /(^|\.)(kiryuu\.(io|to|id|me|cc)|v\d+\.kiryuu\.(to|io))$/i;

  // Wadah gambar chapter.
  const BOX_SELECTOR = "[data-image-data]";

  /** Nomor halaman dari nama file (`1.jpg`, `12.webp`). */
  function pageOf(url) {
    const base = (url.split("?")[0].split("/").pop() || "");
    const m = /^(\d{1,4})\.\w+$/i.exec(base);
    return m ? parseInt(m[1], 10) : null;
  }

  G.register({
    id: "kiryuu",
    label: "Kiryuu",
    autoScroll: false, // gambar sudah ada di HTML, tidak perlu scroll

    match(url) {
      return HOST_RE.test(url.hostname);
    },

    /** Hanya /manga/<judul>/chapter-<n>... yang berisi gambar chapter. */
    isChapterPage(url) {
      return /\/manga\/[^/]+\/chapter-/i.test(url.pathname);
    },

    async collect() {
      const box = document.querySelector(BOX_SELECTOR);
      if (!box) return { urls: [], method: "wadah gambar tidak ditemukan" };

      const items = [];
      box.querySelectorAll("img").forEach((img) => {
        const src = h.preferredSrcOf(img);
        if (!src) return;
        items.push({ url: src, page: pageOf(src) });
      });

      if (!items.length) return { urls: [], method: "tidak ada gambar di wadah" };

      // Dedupe berdasarkan nama file (abaikan query string).
      const byFile = new Map();
      for (const it of items) {
        const key = it.url.split("?")[0].split("/").pop();
        if (!byFile.has(key)) byFile.set(key, it);
      }
      const unique = [...byFile.values()];

      // Urutan: pakai nomor file kalau semua bernomor, selain itu urutan DOM.
      const allNumbered = unique.every((it) => it.page !== null);
      const ordered = allNumbered
        ? [...unique].sort((a, b) => a.page - b.page)
        : unique;

      const urls = h.clean(ordered.map((it) => it.url));

      return {
        urls,
        method: allNumbered
          ? `wadah data-image-data, urut nomor file (${urls.length} halaman)`
          : `wadah data-image-data, urut DOM (${urls.length} halaman)`,
        expected: urls.length,
      };
    },
  });
})();
