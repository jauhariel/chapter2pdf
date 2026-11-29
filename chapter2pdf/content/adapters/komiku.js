// Adapter: Komiku (komiku.org).
//
// Struktur halaman chapter:
//
//   <div id="Baca_Komik">
//     <img src=".../opening.webp">                                  ← sampul promo, harus dibuang
//     <img data-src="https://img.komiku.org/.../1.webp"
//          class="klazy ww" id="1" alt="... gambar 1">              ← halaman komik
//     ...
//   </div>
//
// Catatan penting:
//  - URL asli ada di `data-src`; `src` baru diisi setelah lazy-load (IntersectionObserver).
//  - Nomor halaman ada di atribut `id`, jadi urutannya bisa dipulihkan tanpa scroll.
//  - Ada global `chapterData` berisi jumlah gambar (`jumlahgambar`) untuk verifikasi.
//  - Server gambar bisa diganti (origin / s1 / s2). Host boleh berbeda,
//    path-nya tetap, jadi kita ikuti apa pun yang ada di DOM.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  // Selector gambar halaman: class `ww` hanya dipakai untuk gambar chapter.
  const PAGE_SELECTOR = "img.ww";
  const CONTAINER_SELECTOR = "#Baca_Komik";

  G.register({
    id: "komiku",
    label: "Komiku",
    autoScroll: true,

    match(url) {
      return /(^|\.)komiku\.(org|to|com|id)$/i.test(url.hostname);
    },

    async collect() {
      // Jumlah gambar resmi ada di atribut (lebih andal daripada mem-parse
      // `var chapterData={...}` yang memakai key tanpa tanda kutip / bukan JSON).
      const infoEl = document.querySelector(".chapterInfo[valueGambar]");
      const expected = infoEl ? parseInt(infoEl.getAttribute("valueGambar"), 10) || 0 : 0;

      // 1) jalur utama: img.ww dengan nomor di atribut id
      let urls = h.clean(h.collectNumbered(PAGE_SELECTOR));
      let method = "img.ww";

      // 2) fallback bila class situs berubah: gambar bernomor di wadah baca
      if (!urls.length) {
        urls = h.clean(h.collectNumbered(`${CONTAINER_SELECTOR} img`));
        method = "wadah baca (fallback)";
      }

      // 3) fallback terakhir: scan DOM bebas
      if (!urls.length) {
        urls = h.clean(h.scanDomImages());
        method = "scan halaman (fallback)";
      }

      if (!urls.length) return { urls: [], method: "tidak ada gambar" };

      return {
        urls,
        method: expected ? `${method} (${urls.length}/${expected} halaman)` : method,
        expected,
      };
    },
  });
})();
