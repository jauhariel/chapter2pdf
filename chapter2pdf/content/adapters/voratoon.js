// Adapter: VoraToon (voratoon.co / 13.voratoon.com / voratoon.id).
//
// Situs ini Next.js dan sudah server-rendered, jadi gambar halaman chapter
// tersedia langsung di HTML — tidak perlu API terpisah.
//
// Struktur:
//   <img alt="Chapter 119 page 1"
//        src="https://cdn.voratoon.com/wp-content/img/A/<Judul>/<chapter>-<hash>/001-<hash>.jpg">
//
// Ciri khas:
//  - Nomor halaman TERSEDIA DI DUA TEMPAT: atribut `alt` ("... page 1") dan
//    awalan nama file ("001-", "002-"). Keduanya konsisten, jadi urutan aman
//    walau DOM berubah.
//  - Path khas: `/wp-content/img/<huruf>/<Judul>/<chapter>-<hash>/`.
//    Cover series (`cvr.voratoon.id`) dan ikon UI tidak memakai path ini.
//  - CDN `cdn.voratoon.com` MEMERLUKAN Referer; tanpa itu balasannya 403.
//    Fetch dari konteks halaman sudah membawa Referer yang benar, dan kalau
//    gagal jalur background menyuntik header Referer via DNR — jadi kedua
//    jalur sudah tertangani tanpa konfigurasi tambahan di adapter.
//  - `voratoon.id` adalah halaman GERBANG (pemilih domain/VPN), bukan reader.
//    Di sana adapter tidak menemukan gambar; popup akan menampilkan pesan
//    "bukan halaman chapter" karena URL-nya tidak cocok pola chapter.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  // Path gambar halaman chapter.
  const PAGE_PATH_RE = /\/wp-content\/img\/[^/]+\/[^/]+\/[^/]+\//i;
  const HOSTS = ["voratoon.co", "voratoon.com", "voratoon.id", "voratoon.me"];

  /** Nomor halaman dari atribut alt ("Chapter 119 page 7"). */
  function pageFromAlt(alt) {
    const m = /page\s*(\d+)\s*$/i.exec((alt || "").trim());
    return m ? parseInt(m[1], 10) : null;
  }

  /** Nomor halaman dari nama file ("001-hash.jpg"). */
  function pageFromFile(url) {
    const base = (url.split("?")[0].split("/").pop() || "");
    const m = /^(\d{1,4})[-_.]/i.exec(base);
    return m ? parseInt(m[1], 10) : null;
  }

  G.register({
    id: "voratoon",
    label: "VoraToon",
    autoScroll: true,

    match(url) {
      return HOSTS.some((host) => url.hostname === host || url.hostname.endsWith("." + host));
    },

    /**
     * Hanya halaman /series/<judul>/chapter/<n> yang berisi gambar chapter.
     * Halaman gerbang (voratoon.id) dan beranda tidak lolos, sehingga popup
     * memberi tahu user untuk membuka chapter dulu.
     */
    isChapterPage(url) {
      return /\/series\/[^/]+\/chapter\/[^/]+/i.test(url.pathname);
    },

    async collect() {
      const items = [];

      document.querySelectorAll("img").forEach((img) => {
        const src = h.preferredSrcOf(img);
        if (!src) return;
        if (!PAGE_PATH_RE.test(src)) return; // buang cover, ikon, badge

        const page = pageFromAlt(img.alt) ?? pageFromFile(src);
        if (page === null) return;

        items.push({
          url: src,
          page,
          top: img.getBoundingClientRect().top + window.scrollY,
        });
      });

      if (!items.length) return { urls: [], method: "tidak ada gambar chapter" };

      // Dedupe berdasarkan nama file (abaikan query string).
      const byFile = new Map();
      for (const it of items) {
        const key = it.url.split("?")[0].split("/").pop();
        if (!byFile.has(key)) byFile.set(key, it);
      }
      const unique = [...byFile.values()];

      // Utamakan nomor halaman; kalau ada yang tidak bernomor, pakai posisi DOM.
      const allNumbered = unique.every((it) => it.page !== null);
      const ordered = allNumbered
        ? [...unique].sort((a, b) => a.page - b.page)
        : [...unique].sort((a, b) => a.top - b.top);

      const urls = h.clean(ordered.map((it) => it.url));

      return {
        urls,
        method: allNumbered
          ? `img chapter, urut nomor halaman (${urls.length} halaman)`
          : `img chapter, urut posisi (${urls.length} halaman)`,
        expected: urls.length,
      };
    },
  });
})();
