// Adapter: MangaDex (mangadex.org).
//
// Situs ini SPA, jadi HTML halaman chapter tidak memuat URL gambar sama sekali.
// Untungnya ada API publik resmi yang mengembalikan SELURUH daftar halaman
// dalam satu permintaan — jadi tidak perlu scroll atau "auto next" untuk
// mengumpulkan gambar satu per satu:
//
//   GET https://api.mangadex.org/chapter/{chapterId}
//   → { data: { attributes: { pages, chapter, volume, externalUrl, ... } } }
//
//   GET https://api.mangadex.org/at-home/server/{chapterId}
//   → { baseUrl: "https://<node>.mangadex.network",
//       chapter: {
//         hash: "2591970d…",
//         data:      ["1-<hash>.png", ...],   // kualitas penuh, urut halaman
//         dataSaver: ["1-<hash>.jpg", ...]    // kualitas hemat, urut sama
//       } }
//
// URL gambar = baseUrl + /data/ + hash + / + data[i]
// (kualitas hemat memakai /data-saver/ + dataSaver[i])
//
// Catatan:
//  - `at-home` hanya boleh dipanggil untuk chapter yang di-host MangaDex.
//    Chapter ber-`externalUrl` (One Piece di MANGA Plus, Solo Leveling di
//    Webnovel, dsb.) tidak punya gambar di sini — adapter memberi pesan jelas
//    alih-alih "0 halaman".
//  - `baseUrl` dijamin valid 15 menit. Cukup untuk satu kali scan + unduh.
//  - CDN gambar tidak mewajibkan Referer (diuji: 200 tanpa Referer), dan
//    `access-control-allow-origin` menggemakan Origin pemanggil, jadi fetch
//    dari content script berhasil. Jalur background (DNR) tetap jadi cadangan.
//  - Batas at-home 40 permintaan/menit. Adapter mengirim 2 permintaan per scan
//    (metadata + at-home), jadi aman.
//  - `data` dan `dataSaver` sejajar indeksnya, jadi data-saver dipakai sebagai
//    URL cadangan per halaman kalau kualitas penuh gagal di-fetch.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  const API_BASE = "https://api.mangadex.org";
  const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

  /**
   * Ambil chapter ID dari URL halaman (/chapter/<uuid>[/<halaman>]).
   *
   * Sengaja HANYA dari segmen `/chapter/`. Kalau UUID dicari di mana pun pada
   * path, halaman judul (`/title/<uuid>/...`) ikut lolos dan popup menampilkan
   * error API 404 alih-alih "ini bukan halaman chapter".
   */
  function chapterIdFromUrl(url) {
    const m = /^\/chapter\/([^/]+)/i.exec(url.pathname);
    if (!m) return null;
    const id = UUID_RE.exec(m[1]);
    return id ? id[0] : null;
  }

  async function apiGet(path) {
    const resp = await fetch(API_BASE + path, {
      credentials: "include", // sesi login ikut terkirim (chapter terkunci usia)
      headers: { Accept: "application/json" },
    });
    let json = null;
    try {
      json = await resp.json();
    } catch {
      // balasan bukan JSON (mis. halaman challenge Cloudflare)
    }
    if (!resp.ok || !json || json.result === "error") {
      const detail =
        json && json.errors && json.errors[0]
          ? json.errors[0].detail || json.errors[0].title
          : "";
      throw new Error(`API MangaDex: HTTP ${resp.status}${detail ? " — " + detail : ""}`);
    }
    return json;
  }

  /** "{baseUrl}/{quality}/{hash}/{file}" sesuai pola resmi at-home. */
  function imageUrl(baseUrl, quality, hash, file) {
    return `${baseUrl.replace(/\/+$/, "")}/${quality}/${hash}/${file}`;
  }

  G.register({
    id: "mangadex",
    label: "MangaDex",
    // Semua URL didapat dari API; tidak ada lazy-load yang perlu di-scroll.
    autoScroll: false,

    match(url) {
      return /(^|\.)mangadex\.(org|com)$/i.test(url.hostname);
    },

    /** Hanya /chapter/<uuid> yang bisa diproses, bukan /title/<uuid>. */
    isChapterPage(url) {
      return !!chapterIdFromUrl(url);
    },

    async collect() {
      const chapterId = chapterIdFromUrl(new URL(location.href));
      if (!chapterId) {
        throw new Error("Chapter ID tidak ditemukan di URL (buka /chapter/<id>)");
      }

      // 1) Metadata: deteksi chapter eksternal / tak tersedia sebelum memanggil
      //    at-home, supaya pesan yang muncul menjelaskan penyebabnya.
      const meta = await apiGet(`/chapter/${chapterId}`);
      const attrs = (meta.data && meta.data.attributes) || {};

      if (attrs.externalUrl) {
        throw new Error(
          "Chapter ini bukan di-host MangaDex (link resmi di situs penerbit). " +
            "Buka chapter yang gambarnya bisa dibaca langsung di MangaDex."
        );
      }
      if (attrs.isUnavailable) {
        throw new Error("Chapter ini ditandai tidak tersedia di MangaDex");
      }

      // 2) at-home: daftar seluruh halaman sekaligus, sudah urut.
      const home = await apiGet(`/at-home/server/${chapterId}`);
      const ch = home.chapter || {};
      const hash = ch.hash || "";
      const full = Array.isArray(ch.data) ? ch.data : [];
      const saver = Array.isArray(ch.dataSaver) ? ch.dataSaver : [];

      if (!home.baseUrl || !hash || !full.length) {
        throw new Error("MangaDex tidak mengirim daftar halaman untuk chapter ini");
      }

      const urls = full.map((file) => imageUrl(home.baseUrl, "data", hash, file));

      // Kualitas hemat sebagai cadangan per halaman. Hanya dipakai kalau
      // jumlahnya sejajar, supaya indeksnya pasti menunjuk halaman yang sama.
      const fallbacksByUrl = {};
      if (saver.length === full.length) {
        urls.forEach((u, i) => {
          const alt = imageUrl(home.baseUrl, "data-saver", hash, saver[i]);
          if (alt && alt !== u) fallbacksByUrl[u] = [alt];
        });
      }

      const expected = Number(attrs.pages) || full.length;
      const label = attrs.chapter
        ? `chapter ${attrs.chapter}${attrs.volume ? ` (vol. ${attrs.volume})` : ""}`
        : "chapter";

      return {
        urls: h.clean(urls),
        fallbacksByUrl,
        method: `API at-home, ${label} — ${urls.length}/${expected} halaman`,
        expected,
        chapterNumber: attrs.chapter || null,
      };
    },
  });
})();
