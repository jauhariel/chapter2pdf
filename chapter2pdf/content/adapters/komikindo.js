// Adapter: Komikindo (komikindo.ch dan mirror domainnya).
//
// Struktur halaman chapter:
//
//   <div id="Baca_Komik">
//     <div class="chapter-image">
//       <img src="https://blogger.googleusercontent...">          ← banner iklan
//       <img src="https://<host>/media/<id>/chapter-<n>/<file>_001.webp
//            data-fallbacks='["https://<host2>/media/...001.webp", ...]'>
//       ...
//
// Ciri khas:
//  - Semua halaman chapter berada di path `/media/<angka>/chapter-<n>/`.
//    Iklan dan aset situs TIDAK memakai path ini — filter ini yang paling andal.
//  - Nomor halaman kadang ada di nama file (`..._001.webp`, `..._002.webp`),
//    tapi sebagian chapter memakai nama hash acak. Jadi urutan utama tetap
//    urutan DOM, dan nomor file dipakai hanya kalau SEMUA file punya nomor.
//  - Domain gambar sering berganti (mirror). Atribut `data-fallbacks` berisi
//    daftar URL alternatif; kita teruskan sebagai cadangan agar fetch bisa
//    diulang kalau host utama mati.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  // Path khas halaman chapter.
  const CHAPTER_PATH_RE = /\/media\/\d+\/chapter-[^/]+\//i;
  const CONTAINER_SELECTOR = "#Baca_Komik, .chapter-image";

  const HOSTS = ["komikindo.ch", "komikindo.id", "komikindo.info", "komikindo.tv"];

  /** Ambil nomor halaman dari nama file (`foo_0012.webp`). */
  function pageNumber(url) {
    const base = (url.split("?")[0].split("/").pop() || "");
    const m = /_(\d{2,4})\.\w+$/.exec(base);
    return m ? parseInt(m[1], 10) : null;
  }

  /** Baca daftar URL cadangan dari data-fallbacks (JSON string). */
  function fallbacksOf(img) {
    const raw = img.getAttribute("data-fallbacks");
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((u) => typeof u === "string" && /^https?:/i.test(u)) : [];
    } catch {
      return [];
    }
  }

  G.register({
    id: "komikindo",
    label: "Komikindo",
    autoScroll: true,

    match(url) {
      return HOSTS.some((host) => url.hostname === host || url.hostname.endsWith("." + host));
    },

    async collect() {
      const container = document.querySelector(CONTAINER_SELECTOR);
      if (!container) return { urls: [], method: "wadah baca tidak ditemukan" };

      // Kumpulkan <img> yang benar-benar halaman chapter.
      const items = [];
      container.querySelectorAll("img").forEach((img) => {
        const src = h.preferredSrcOf(img);
        if (!src) return;
        if (!CHAPTER_PATH_RE.test(src)) return; // buang banner & aset situs
        items.push({
          url: src,
          fallbacks: fallbacksOf(img),
          page: pageNumber(src),
          top: img.getBoundingClientRect().top + window.scrollY,
        });
      });

      if (!items.length) {
        return { urls: [], method: "tidak ada gambar chapter di wadah baca" };
      }

      // Dedupe: satu halaman bisa muncul beberapa kali (mirror host).
      // Identitas = nama file tanpa query.
      const byFile = new Map();
      for (const it of items) {
        const key = it.url.split("?")[0].split("/").pop();
        if (!byFile.has(key)) byFile.set(key, it);
        else {
          // gabungkan fallback agar makin banyak cadangan
          const prev = byFile.get(key);
          prev.fallbacks = [...new Set([...prev.fallbacks, ...it.fallbacks])];
        }
      }
      const unique = [...byFile.values()];

      // Urutan: kalau SEMUA file bernomor, pakai nomornya (paling akurat).
      // Kalau tidak, pakai posisi vertikal di halaman.
      const allNumbered = unique.every((it) => it.page !== null);
      if (allNumbered) {
        unique.sort((a, b) => a.page - b.page);
      } else {
        unique.sort((a, b) => a.top - b.top);
      }

      const ordered = allNumbered
        ? [...unique].sort((a, b) => a.page - b.page)
        : [...unique].sort((a, b) => a.top - b.top);

      const urls = h.clean(ordered.map((it) => it.url));

      // Cadangan per URL: dipakai popup kalau host utama gagal di-fetch.
      const fallbacksByUrl = {};
      for (const it of ordered) {
        if (it.fallbacks.length) fallbacksByUrl[it.url] = it.fallbacks;
      }

      return {
        urls,
        fallbacksByUrl,
        method: allNumbered
          ? `chapter-image, urut nomor file (${urls.length} halaman)`
          : `chapter-image, urut posisi (${urls.length} halaman)`,
        expected: urls.length,
      };
    },
  });
})();
