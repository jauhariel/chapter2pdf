// Adapter: Weeb Central (weebcentral.com).
//
// Halaman chapter-nya kosong saat HTML awal diterima: gambar dimuat belakangan
// oleh Alpine.js ke dalam `<section id="chapter-images"></section>`. Jadi scan
// DOM tidak bisa dipakai. Untungnya endpoint yang dipakai Alpine juga bisa
// dipanggil langsung, dan mengembalikan SELURUH halaman dalam satu respons —
// tidak perlu scroll atau "auto next":
//
//   GET https://weebcentral.com/chapters/{chapterId}/images
//       ?is_prev=False&current_page=1&reading_style=long_strip
//
//   → <section id="chapter-images">
//       <img src="https://scans-hot.planeptune.us/manga/<Judul>/0138-001.png"
//            alt="Page 1">
//       <img src=".../0138-002.png" alt="Page 2">
//       …
//     </section>
//
// Catatan penting:
//  - Endpoint ini mengembalikan FRAGMEN HTML, bukan JSON, jadi di-parse lewat
//    DOMParser.
//  - `reading_style` WAJIB `long_strip`. Nilai `page` (mode baca satu halaman)
//    mengembalikan 0 gambar — diuji langsung.
//  - `current_page` tidak memotong daftar: 1, 5, dan 15 menghasilkan 15
//    halaman yang sama. Tetap dikirim karena itu yang dipakai situsnya.
//  - Header `HX-Request` TIDAK diperlukan (diuji: 200 tanpa header itu).
//  - Host CDN BERVARIASI antar judul (scans-hot.planeptune.us,
//    scans.lastation.us, …), jadi host tidak boleh di-hardcode. Yang stabil:
//    path `/manga/<Judul>/`, nama file `<chapter>-<halaman>.<ext>`, dan
//    `alt="Page N"`.
//  - CDN gambar TIDAK mengirim header CORS dan TIDAK mewajibkan Referer.
//    Karena tanpa CORS, fetch dari content script akan ditolak browser; jalur
//    background (service worker + DNR) yang mengambilnya. Popup sudah
//    mencoba jalur halaman lebih dulu lalu jatuh ke background, jadi tidak
//    perlu konfigurasi tambahan di adapter.
//  - Nomor halaman tersedia di DUA tempat yang konsisten: `alt="Page N"` dan
//    nama file (`0138-001.png`). Adapter memakai `alt`, lalu nama file sebagai
//    cadangan, sehingga urutan tetap benar walau DOM berubah.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  // Chapter ID berupa ULID 26 karakter (mis. 01M6XV4HYEG7MGQ257G3NSWYHP).
  const ULID = /[0-9A-HJKMNP-TV-Z]{26}/i;

  /**
   * Ambil chapter ID dari URL halaman: /chapters/<ulid>[/...].
   * Hanya dari segmen `/chapters/` supaya halaman series
   * (`/series/<ulid>/<judul>`) tidak ikut dianggap chapter.
   */
  function chapterIdFromUrl(url) {
    const m = /^\/chapters\/([^/]+)/i.exec(url.pathname);
    if (!m) return null;
    const id = ULID.exec(m[1]);
    return id ? id[0].toUpperCase() : null;
  }

  /** Nomor halaman dari atribut alt ("Page 7"). */
  function pageFromAlt(alt) {
    const m = /^page\s*(\d+)$/i.exec((alt || "").trim());
    return m ? parseInt(m[1], 10) : null;
  }

  /** Nomor halaman dari nama file ("0138-007.png" → 7). */
  function pageFromFile(url) {
    const base = (url.split("?")[0].split("/").pop() || "");
    const m = /-(\d{2,4})\.\w+$/.exec(base);
    return m ? parseInt(m[1], 10) : null;
  }

  /** Nama file tanpa query — dipakai untuk dedupe. */
  function fileOf(url) {
    return url.split("?")[0].split("/").pop() || url;
  }

  async function fetchPages(chapterId) {
    const api =
      `${location.origin}/chapters/${chapterId}/images` +
      `?is_prev=False&current_page=1&reading_style=long_strip`;

    const resp = await fetch(api, {
      credentials: "include", // sesi login ikut, untuk chapter terkunci
      headers: { Accept: "text/html" },
    });
    if (!resp.ok) throw new Error(`Endpoint gambar: HTTP ${resp.status}`);

    // Chapter yang tidak ada dijawab dengan 307 ke /404, dan fetch mengikuti
    // redirect itu sehingga status akhirnya tetap 200. Deteksi dari URL akhir
    // supaya pesan yang muncul jelas, bukan "0 halaman".
    if (/\/404(?:[?#]|$)/.test(resp.url || "")) {
      throw new Error("Chapter tidak ditemukan di Weeb Central (mungkin sudah dihapus)");
    }

    const html = await resp.text();
    if (!html || html.length < 100) {
      throw new Error("Endpoint gambar mengirim respons kosong");
    }

    // Fragmen HTML → dokumen lepas, supaya querySelector bisa dipakai.
    const doc = new DOMParser().parseFromString(html, "text/html");

    const items = [];
    doc.querySelectorAll("img").forEach((img) => {
      const src = img.getAttribute("src") || img.getAttribute("data-src");
      if (!src || !/^https?:/i.test(src)) return;
      // hanya gambar chapter: path /manga/<judul>/<file>
      if (!/\/manga\/[^/]+\/[^/]+$/i.test(src.split("?")[0])) return;

      const page = pageFromAlt(img.getAttribute("alt")) ?? pageFromFile(src);
      items.push({ url: src, page });
    });

    return items;
  }

  G.register({
    id: "weebcentral",
    label: "Weeb Central",
    // Semua URL didapat dari endpoint; tidak ada lazy-load yang perlu di-scroll.
    autoScroll: false,

    match(url) {
      return /(^|\.)weebcentral\.com$/i.test(url.hostname);
    },

    /** Hanya /chapters/<ulid> yang bisa diproses, bukan /series/<ulid>. */
    isChapterPage(url) {
      return !!chapterIdFromUrl(url);
    },

    async collect() {
      const chapterId = chapterIdFromUrl(new URL(location.href));
      if (!chapterId) {
        throw new Error("Chapter ID tidak ditemukan di URL (buka /chapters/<id>)");
      }

      const items = await fetchPages(chapterId);
      if (!items.length) {
        return { urls: [], method: "tidak ada gambar chapter di endpoint" };
      }

      // Dedupe berdasarkan nama file (abaikan query string).
      const byFile = new Map();
      for (const it of items) {
        const key = fileOf(it.url);
        if (!byFile.has(key)) byFile.set(key, it);
      }
      const unique = [...byFile.values()];

      // Urut: nomor halaman kalau semua bernomor, selain itu urutan endpoint.
      const allNumbered = unique.every((it) => it.page !== null);
      const ordered = allNumbered
        ? [...unique].sort((a, b) => a.page - b.page)
        : unique;

      const urls = h.clean(ordered.map((it) => it.url));

      return {
        urls,
        method: allNumbered
          ? `endpoint chapter-images, urut nomor halaman (${urls.length} halaman)`
          : `endpoint chapter-images, urut respons (${urls.length} halaman)`,
        expected: urls.length,
      };
    },
  });
})();
