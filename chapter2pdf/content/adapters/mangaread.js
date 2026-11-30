// Adapter: Manga Read (www.mangaread.org).
//
// Situs WordPress + theme Madara, server-rendered: seluruh URL halaman sudah
// ada di HTML awal, jadi tidak perlu scroll dan tidak perlu API tambahan.
//
//   <div class="reading-content">
//     <img id="image-0" class="wp-manga-chapter-img"
//          src="			 
//  			https://www.mangaread.org/wp-content/uploads/WP-manga/data/
//              manga_6182613be0740/61f0bf52920bbedcaeed2e84e5e34950/2.jpeg">
//     <img id="image-1" … /3.jpeg>
//     …
//   </div>
//
// Ciri khas dan jebakannya:
//  - Wadah `reading-content` memisahkan gambar chapter dari logo, ikon, dan
//    pixel tracker (yandex metrica) yang ada di luar wadah.
//  - Nomor halaman ada di atribut `id` (`image-0`, `image-1`, …) dan selalu
//    berurutan 0..n-1. Nomor di NAMA FILE TIDAK bisa dipakai: penomorannya
//    bergeser per chapter (chapter 210 mulai dari `2.jpeg`, chapter lain mulai
//    dari `3.jpeg`). Jadi `id` yang jadi acuan, bukan nama file.
//  - Nilai `src` mengandung TAB/baris baru di depan (artefak template situs),
//    jadi WAJIB di-trim. Tanpa trim, URL-nya tidak valid.
//  - `src` sudah berisi URL asli; tidak ada lazy-load atribut di halaman ini.
//  - **Referer menentukan isi gambar.** Diuji langsung: tanpa Referer atau
//    dengan Referer halaman chapter → halaman komik asli (JPEG 720×10000,
//    ~1,3 MB). Dengan Referer dari domain lain → server menyajikan GAMBAR
//    IKLAN (PNG 2172×724). Origin tidak berpengaruh, hanya Referer.
//    Karena itu jalur yang menyuntik Referer halaman (fetch dari content
//    script, atau background via DNR) yang harus dipakai. Adapter tidak perlu
//    konfigurasi tambahan untuk ini, tapi jangan pernah mengambil gambar
//    dengan Referer yang dikosongkan.
//  - Gambar tidak mengirim header CORS, jadi kalau fetch dari halaman ditolak
//    browser, jalur background yang mengambilnya.
//  - Kontennya webtoon: halaman sangat panjang (720×10000). Pemecahan/penskalaan
//    ditangani pembuat PDF, bukan adapter.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  // Wadah gambar chapter. `reading-content` ada di semua halaman chapter
  // theme Madara; `.wp-manga-chapter-img` dipakai sebagai cadangan.
  const CONTAINER_SELECTOR = ".reading-content";

  /** Nomor halaman dari atribut id ("image-7" → 7). */
  function pageFromId(img) {
    const m = /^image-(\d+)$/.exec(img.id || "");
    return m ? parseInt(m[1], 10) : null;
  }

  /** Path khas gambar chapter. */
  function isChapterImage(url) {
    return /\/wp-content\/uploads\/WP-manga\//i.test(url);
  }

  G.register({
    id: "mangaread",
    label: "Manga Read",
    // Gambar sudah ada di HTML, tidak perlu scroll.
    autoScroll: false,

    match(url) {
      return /(^|\.)mangaread\.org$/i.test(url.hostname);
    },

    /** Hanya /manga/<slug>/chapter-<n>/ yang berisi gambar chapter. */
    isChapterPage(url) {
      return /^\/manga\/[^/]+\/chapter-[^/]+/i.test(url.pathname);
    },

    async collect() {
      const container = document.querySelector(CONTAINER_SELECTOR);
      const scope = container || document;

      const byPage = new Map(); // nomor halaman -> URL

      scope.querySelectorAll("img").forEach((img) => {
        // Nilai src punya TAB/newline di depan → trim wajib.
        const raw =
          img.getAttribute("data-src") || img.getAttribute("src") || "";
        const src = String(raw).trim();
        if (!src || !/^https?:/i.test(src)) return;

        // Buang logo, ikon, dan pixel tracker di luar wadah.
        if (!isChapterImage(src)) return;

        const page = pageFromId(img);
        if (page === null || byPage.has(page)) return;

        byPage.set(page, src);
      });

      if (!byPage.size) {
        return { urls: [], method: "tidak ada gambar chapter di wadah baca" };
      }

      const ordered = [...byPage.entries()].sort((a, b) => a[0] - b[0]);
      const urls = h.clean(ordered.map((e) => e[1]));

      return {
        urls,
        method: `reading-content, urut id halaman (${urls.length} halaman)`,
        expected: urls.length,
      };
    },
  });
})();
