// Adapter generik: jaring pengaman untuk situs yang belum punya adapter khusus.
//
// Tidak pernah menolak halaman (match selalu true), tapi selalu didaftarkan
// TERAKHIR supaya adapter khusus menang lebih dulu.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  G.register({
    id: "generic",
    label: "Umum",
    autoScroll: true,

    match() {
      return true;
    },

    async collect() {
      // Coba pola paling umum dulu, baru scan bebas.
      const numbered = h.clean(h.collectNumbered("img"));
      if (numbered.length >= 3) {
        return { urls: numbered, method: "atribut nomor halaman" };
      }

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

      return { urls: h.scanDomImages(), method: "scan halaman" };
    },
  });
})();
