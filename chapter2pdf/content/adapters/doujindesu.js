// Adapter: Doujindesu & situs bertema sama (WP MangaStream / ts_reader).
//
// Ciri khas: halaman chapter menyimpan daftar URL halaman di script inline
//
//   ts_reader.run({ "sources": [{ "images": ["https://...", ...] }], ... })
//
// Ini sumber paling akurat (urutan & jumlah dijamin), jadi dicoba pertama.

(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  const HOSTS = [
    "doujindesu.tv",
    "doujindesu.xxx",
    "doujindesu.com",
    "doujindesu.org",
    "doujin.desu.xxx",
  ];

  G.register({
    id: "doujindesu",
    label: "Doujindesu",
    autoScroll: true,

    match(url) {
      return HOSTS.some((host) => url.hostname === host || url.hostname.endsWith("." + host));
    },

    async collect() {
      // 1) config resmi pembaca
      const config = h.jsonAfter("ts_reader.run(");
      if (config) {
        const sources = Array.isArray(config.sources) ? config.sources : [];
        let idx = 0;
        if (Array.isArray(config.current) && Number.isInteger(+config.current[0])) {
          idx = +config.current[0];
        }
        const src = sources[idx] || sources[0];
        const urls = h.clean((src && src.images) || []);
        if (urls.length) return { urls, method: "config pembaca" };
      }

      // 2) atribut alt="Page N"
      const map = new Map();
      document.querySelectorAll("img").forEach((img) => {
        const m = /^page\s*(\d+)$/i.exec((img.alt || "").trim());
        if (!m) return;
        const src = h.srcOf(img);
        if (!src) return;
        const n = +m[1];
        if (!map.has(src) || map.get(src) > n) map.set(src, n);
      });
      if (map.size) {
        const urls = [...map.entries()].sort((a, b) => a[1] - b[1]).map((e) => e[0]);
        return { urls: h.clean(urls), method: "atribut halaman" };
      }

      // 3) scan DOM
      return { urls: h.scanDomImages(), method: "scan halaman" };
    },
  });
})();
