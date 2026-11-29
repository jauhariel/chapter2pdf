// Adapter generik: jaring pengaman untuk situs yang belum punya adapter khusus.
//
// Tidak pernah menolak halaman (match selalu true), tapi selalu didaftarkan
// TERAKHIR supaya adapter khusus menang lebih dulu.
//
// Tiga strategi, dicoba berurutan:
//   1. atribut bernomor (id / data-page)  -> urutan paling akurat
//   2. scan DOM biasa                      -> <img> + background-image
//   3. deteksi API internal                -> untuk situs SPA yang tidak
//      menaruh <img> di HTML sama sekali

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  /** Awalan path gambar yang biasa dipakai situs komik. */
  const IMG_HINT = /(?:^|[/_-])(?:upload|uploads|chapter|chapters|page|pages|images?|img|komik|manga|comic|media|reader)[/_-]/i;

  /**
   * Cari daftar URL gambar dari respons JSON apa pun.
   *
   * Dirancang longgar karena tiap situs memakai bentuk berbeda:
   *   { data: { images: [...] } }        bentuk bersarang
   *   { chapter: { data: ["1.jpg"] } }   (MangaDex-style)
   *   { images: [{ url, page }] }
   *
   * Kuncinya: kumpulkan semua array yang mayoritas isinya URL gambar.
   */
  function findImageArrays(node, depth = 0, out = []) {
    if (!node || depth > 6) return out;

    if (Array.isArray(node)) {
      const urls = [];
      for (const item of node) {
        if (typeof item === "string") {
          if (/^https?:\/\//i.test(item) && (IMG_HINT.test(item) || /\.(?:jpe?g|png|webp|gif|avif)(?:[?#]|$)/i.test(item))) {
            urls.push(item);
          }
        } else if (item && typeof item === "object") {
          // objek gambar: { url } / { src } / { path } / { image }
          for (const k of ["url", "src", "path", "image", "image_url", "imageUrl", "link"]) {
            const v = item[k];
            if (typeof v === "string" && /^https?:\/\//i.test(v)) { urls.push(v); break; }
          }
        }
      }
      if (urls.length >= 2) out.push(urls);
      // tetap telusuri anak-anaknya
      for (const item of node) if (item && typeof item === "object") findImageArrays(item, depth + 1, out);
      return out;
    }

    if (typeof node === "object") {
      for (const v of Object.values(node)) findImageArrays(v, depth + 1, out);
    }
    return out;
  }

  /**
   * Coba beberapa endpoint API yang umum dipakai situs komik, berdasarkan
   * informasi yang sudah ada di URL halaman sendiri.
   */
  async function tryInternalApi(url) {
    const m = /\/komik\/read\/([^/]+)\/(\d+)/i.exec(url.pathname);
    if (!m) return null; // pola /komik/read/<slug>/<chapter> yang dikenal

    const [, slug, index] = m;
    const candidates = [
      `${url.origin}/api/komik/chapter?slug=${encodeURIComponent(slug)}&index=${encodeURIComponent(index)}`,
      `${url.origin}/api/comic/chapter?slug=${encodeURIComponent(slug)}&index=${encodeURIComponent(index)}`,
    ];

    for (const api of candidates) {
      try {
        const resp = await fetch(api, {
          credentials: "include",
          headers: { Accept: "application/json" },
        });
        if (!resp.ok) continue;
        const ct = resp.headers.get("content-type") || "";
        if (!ct.includes("json")) continue;

        const json = await resp.json();
        const arrays = findImageArrays(json);
        if (!arrays.length) continue;

        // ambil array terpanjang (paling mungkin daftar halaman)
        const best = arrays.sort((a, b) => b.length - a.length)[0];
        if (best.length >= 2) {
          return { urls: h.clean(best), method: "API internal situs" };
        }
      } catch {
        // endpoint ini gagal -> coba berikutnya
      }
    }
    return null;
  }

  G.register({
    id: "generic",
    label: "Umum",
    autoScroll: true,

    match() {
      return true;
    },

    async collect() {
      // 1) atribut bernomor
      const numbered = h.clean(h.collectNumbered("img"));
      if (numbered.length >= 3) {
        return { urls: numbered, method: "atribut nomor halaman" };
      }

      // 2) alt="Page N"
      const altPages = new Map();
      document.querySelectorAll("img").forEach((img) => {
        const m = /^(?:page|halaman|gambar)\s*(\d+)$/i.exec((img.alt || "").trim());
        if (!m) return;
        const src = h.srcOf(img);
        if (!src) return;
        const n = +m[1];
        if (!altPages.has(src) || altPages.get(src) > n) altPages.set(src, n);
      });
      if (altPages.size >= 2) {
        const urls = [...altPages.entries()].sort((a, b) => a[1] - b[1]).map((e) => e[0]);
        return { urls: h.clean(urls), method: "atribut alt" };
      }

      // 3) scan DOM
      const scanned = h.scanDomImages();
      if (scanned.length >= 2) {
        return { urls: scanned, method: "scan halaman" };
      }

      // 4) API internal — untuk SPA yang tidak punya <img> di HTML
      const api = await tryInternalApi(new URL(location.href));
      if (api) return api;

      return { urls: scanned, method: "scan halaman" };
    },
  });
})();
