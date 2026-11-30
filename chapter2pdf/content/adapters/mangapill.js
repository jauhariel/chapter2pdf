// Adapter: Mangapill (mangapill.com).
//
// Halaman chapter-nya server-rendered: seluruh URL halaman sudah ada di HTML
// awal, jadi tidak perlu scroll dan tidak perlu API tambahan.
//
//   <img class="js-page"
//        data-src="https://cdn.readdetectiveconan.com/file/mangap/2026/48/
//                  7529/10141000/01a22881-…/1.png"
//        alt="Kagurabachi Chapter 141 Page 1"
//        loading="lazy" width="784" height="1145">
//
// Ciri khas:
//  - `img.js-page` adalah SATU-SATUNYA <img> di halaman chapter (diuji: 15
//    <img> total, semuanya js-page). Tidak ada logo/banner yang perlu disaring,
//    tapi filternya tetap dipakai sebagai jaring pengaman.
//  - URL asli ada di `data-src`; atribut `src` sengaja dibiarkan kosong dan
//    baru diisi oleh lazy-loader situs. Karena itu adapter membaca `data-src`
//    lebih dulu — gambar tidak perlu benar-benar termuat agar bisa didaftar.
//  - Nomor halaman tersedia di DUA tempat yang konsisten: awalan nama file
//    (`1.png`, `14.jpeg`) dan akhir atribut `alt` ("… Page 14"). Adapter
//    memakai `alt`, lalu nama file sebagai cadangan.
//  - Semua halaman satu chapter berada di SATU direktori CDN
//    (`…/<judul-id>/<chapter-id>/<uuid>/`), jadi filternya sederhana.
//  - Ekstensi bisa `png` atau `jpeg` — jangan diasumsikan.
//  - CDN `cdn.readdetectiveconan.com` MEWAJIBKAN Referer dari mangapill.com:
//    tanpa Referer → 403, dengan `https://example.com/` → 403, dengan
//    `https://mangapill.com/` atau URL chapter → 200. Fetch dari konteks
//    halaman sudah membawa Referer yang benar; kalau gagal, jalur background
//    menyuntik Referer via DNR. Keduanya sudah ada, tanpa konfigurasi
//    tambahan di adapter.
//  - CDN tidak mengirim header CORS, jadi jalur background yang dipakai kalau
//    fetch dari halaman ditolak browser.
//  - Sebagian halaman chapter memang berisi halaman nyaris kosong (mis. jeda
//    antar adegan). File-nya tetap JPEG valid dengan dimensi benar, tapi
//    ukurannya bisa di bawah 2 KB. Itu bukan kegagalan unduh — jangan
//    membuang gambar berdasarkan ukuran file di adapter.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  // Kelas khusus gambar halaman. Satu-satunya <img> di halaman chapter.
  const PAGE_SELECTOR = "img.js-page";

  /** Nomor halaman dari akhir atribut alt ("Kagurabachi Chapter 141 Page 7"). */
  function pageFromAlt(alt) {
    const m = /page\s*(\d+)\s*$/i.exec((alt || "").trim());
    return m ? parseInt(m[1], 10) : null;
  }

  /** Nomor halaman dari nama file ("7.png" → 7, "14.jpeg" → 14). */
  function pageFromFile(url) {
    const base = (url.split("?")[0].split("/").pop() || "");
    const m = /^(\d{1,4})\.\w+$/.exec(base);
    return m ? parseInt(m[1], 10) : null;
  }

  /** Nama file tanpa query — dipakai untuk dedupe. */
  function fileOf(url) {
    return url.split("?")[0].split("/").pop() || url;
  }

  G.register({
    id: "mangapill",
    label: "Mangapill",
    // Gambar sudah ada di HTML (data-src), tidak perlu scroll.
    autoScroll: false,

    match(url) {
      return /(^|\.)mangapill\.com$/i.test(url.hostname);
    },

    /** Hanya /chapters/<id>-<id>/<slug> yang berisi gambar chapter. */
    isChapterPage(url) {
      return /^\/chapters\/[^/]+/i.test(url.pathname);
    },

    async collect() {
      const items = [];

      document.querySelectorAll(PAGE_SELECTOR).forEach((img) => {
        // data-src lebih dulu: `src` kosong sampai lazy-loader situs jalan.
        const src =
          img.getAttribute("data-src") ||
          img.getAttribute("data-lazy-src") ||
          h.preferredSrcOf(img);
        if (!src || !/^https?:/i.test(src)) return;

        const page = pageFromAlt(img.getAttribute("alt")) ?? pageFromFile(src);
        items.push({ url: src, page });
      });

      // Jaring pengaman: kalau kelas situs berubah, pakai gambar CDN yang
      // bentuk URL-nya khas Mangapill.
      if (!items.length) {
        document.querySelectorAll("img").forEach((img) => {
          const src = h.preferredSrcOf(img);
          if (!src || !/^https?:/i.test(src)) return;
          if (!/\/file\/mangap\//i.test(src)) return;
          const page = pageFromAlt(img.getAttribute("alt")) ?? pageFromFile(src);
          items.push({ url: src, page });
        });
      }

      if (!items.length) return { urls: [], method: "tidak ada gambar chapter" };

      // Dedupe berdasarkan nama file (abaikan query string).
      const byFile = new Map();
      for (const it of items) {
        const key = fileOf(it.url);
        if (!byFile.has(key)) byFile.set(key, it);
      }
      const unique = [...byFile.values()];

      // Urut: nomor halaman kalau semua bernomor, selain itu urutan DOM.
      const allNumbered = unique.every((it) => it.page !== null);
      const ordered = allNumbered
        ? [...unique].sort((a, b) => a.page - b.page)
        : unique;

      const urls = h.clean(ordered.map((it) => it.url));

      return {
        urls,
        method: allNumbered
          ? `img.js-page, urut nomor halaman (${urls.length} halaman)`
          : `img.js-page, urut DOM (${urls.length} halaman)`,
        expected: urls.length,
      };
    },
  });
})();
