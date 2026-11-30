// Adapter: Mgeko (mgeko.cc, www.mgeko.cc).
//
// Halaman bacanya server-rendered: seluruh URL halaman sudah ada di HTML awal,
// jadi tidak perlu scroll dan tidak perlu API tambahan.
//
//   <img class="mgr-page"
//        src="https://imgsrv5.com/sv2/comic/<slug>/chapter-<n>/0.jpg"
//        alt="<Judul> chapter <n>-eng-li, page 1">
//   <img class="mgr-page" src=".../1.jpg" alt="..., page 2">
//   …
//   <img class="mgr-page" src="https://imgsrv5.com/credits-mgeko.png"
//        alt="Mgeko credits">                       ← BUKAN halaman chapter
//
// Jebakan yang sudah ditangani:
//  - Nomor di NAMA FILE mulai dari 0 (`0.jpg` = halaman pertama), sedangkan
//    nomor di `alt` mulai dari 1 ("page 1"). Dua sumber ini beda basis, jadi
//    mengurutkan dengan nomor file akan menggeser seluruh urutan. Adapter
//    memakai nomor dari `alt` sebagai acuan utama.
//  - Elemen terakhir berkelas `mgr-page` adalah gambar KREDIT SITUS
//    (`/credits-mgeko.png`) yang muncul di setiap chapter. Tanpa penyaringan,
//    gambar ini masuk PDF sebagai halaman terakhir. Filter utama: hanya
//    terima URL yang punya path `/comic/<slug>/chapter-<n>/<angka>.<ext>`.
//    `alt`-nya juga tidak bernomor, jadi ketiadaan nomor jadi saringan kedua.
//  - Host CDN bisa berbeda (`imgsrv5.com` dan kemungkinan server lain seperti
//    pada situs sejenis), jadi host tidak di-hardcode. Yang stabil adalah
//    path `/sv2/comic/<slug>/chapter-<n>/`.
//  - CDN tidak mewajibkan Referer (diuji: 200 tanpa Referer) dan tidak
//    mengirim header CORS, jadi gambar diambil lewat jalur background.
//  - `IntersectionObserver` yang ada di halaman hanya dipakai untuk memuat
//    komentar, bukan gambar — semua halaman sudah ada di HTML.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  // Gambar halaman chapter.
  const PAGE_SELECTOR = "img.mgr-page";
  // Path khas halaman chapter: /comic/<slug>/chapter-<n>/<angka>.<ext>
  const PAGE_PATH_RE = /\/comic\/[^/]+\/chapter-[^/]+\/(\d+)\.(?:jpe?g|png|webp|avif)$/i;

  /** Nomor halaman dari akhir `alt` ("… chapter 1-eng-li, page 7" → 7). */
  function pageFromAlt(alt) {
    const m = /page\s*(\d+)\s*$/i.exec((alt || "").trim());
    return m ? parseInt(m[1], 10) : null;
  }

  /** Nama file tanpa query — dipakai untuk dedupe. */
  function fileOf(url) {
    return url.split("?")[0].split("/").pop() || url;
  }

  G.register({
    id: "mgeko",
    label: "Mgeko",
    // Gambar sudah ada di HTML, tidak perlu scroll.
    autoScroll: false,

    match(url) {
      return /(^|\.)mgeko\.(cc|com|to)$/i.test(url.hostname);
    },

    /** Hanya /reader/<bahasa>/<slug>-chapter-<n>-... yang berisi gambar. */
    isChapterPage(url) {
      return /^\/reader\/[^/]+\/[^/]+/i.test(url.pathname);
    },

    async collect() {
      const byPage = new Map(); // nomor halaman -> URL

      document.querySelectorAll(PAGE_SELECTOR).forEach((img) => {
        const src =
          img.getAttribute("src") ||
          img.getAttribute("data-src") ||
          h.preferredSrcOf(img);
        if (!src || !/^https?:/i.test(src)) return;

        // Saringan utama: hanya URL ber-path halaman chapter. Ini yang
        // membuang logo, placeholder, dan credits-mgeko.png.
        const m = PAGE_PATH_RE.exec(src.split("?")[0]);
        if (!m) return;

        // Nomor dari `alt` (1-based) lebih dipercaya daripada nama file
        // (0-based). Kalau `alt` tidak ada, pakai nomor file + 1 supaya
        // basisnya sama.
        const page = pageFromAlt(img.getAttribute("alt")) ?? parseInt(m[1], 10) + 1;
        if (!Number.isFinite(page) || byPage.has(page)) return;

        byPage.set(page, src);
      });

      if (!byPage.size) return { urls: [], method: "tidak ada gambar chapter" };

      const ordered = [...byPage.entries()].sort((a, b) => a[0] - b[0]);
      const urls = h.clean(ordered.map((e) => e[1]));

      return {
        urls,
        method: `img.mgr-page, urut nomor halaman (${urls.length} halaman)`,
        expected: urls.length,
      };
    },
  });
})();
