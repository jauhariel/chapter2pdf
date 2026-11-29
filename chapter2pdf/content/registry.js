// Registry adapter situs + helper bersama.
//
// Setiap platform cukup mendaftarkan satu objek adapter:
//
//   Chapter2Pdf.register({
//     id:      "komiku",                          // id unik
//     label:   "Komiku",                          // nama tampil di popup
//     match:   (url) => boolean,                  // cocok untuk halaman ini?
//     collect: async (ctx) => ({                  // wajib: kembalikan URL gambar
//       urls:  ["https://...", ...],              //   urutan = urutan halaman
//       method: "label sumber"                    //   ditampilkan di popup
//     }),
//     autoScroll: true,                           // perlu scroll untuk lazy-load?
//   });
//
// Adapter pertama yang `match` dan berhasil menghasilkan gambar yang dipakai.
// Kalau semua gagal, `generic` jadi jaring pengaman terakhir.

(() => {
  if (window.__Chapter2Pdf) return; // hindari injeksi ganda

  const adapters = [];

  const Chapter2Pdf = {
    /** Daftarkan adapter. Urutan pemanggilan = urutan prioritas. */
    register(adapter) {
      if (!adapter || !adapter.id || typeof adapter.match !== "function" ||
          typeof adapter.collect !== "function") {
        console.warn("[Chapter2Pdf] adapter tidak valid, dilewati:", adapter);
        return;
      }
      if (adapters.some((a) => a.id === adapter.id)) return;
      adapters.push(adapter);
    },

    /** Semua adapter yang cocok dengan halaman aktif. */
    matching() {
      const url = new URL(location.href);
      return adapters.filter((a) => {
        try {
          return a.match(url);
        } catch {
          return false;
        }
      });
    },

    /** Adapter terbaik untuk halaman ini (null kalau tidak ada). */
    find() {
      return this.matching()[0] || null;
    },

    /** Daftar adapter (debug / info popup). */
    list() {
      return adapters.map((a) => ({ id: a.id, label: a.label }));
    },
  };

  // ---------- Helper umum untuk adapter ----------

  const helpers = {
    /**
     * Ambil sebuah objek JSON literal yang diawali `needle` dari <script> inline.
     * Dipakai untuk config pembaca seperti `ts_reader.run({...})` atau
     * `var chapterData={...};`.
     */
    jsonAfter(needle) {
      for (const s of document.querySelectorAll("script:not([src])")) {
        const t = s.textContent || "";
        const i = t.indexOf(needle);
        if (i === -1) continue;
        const start = t.indexOf("{", i);
        if (start === -1) continue;

        // cari kurung tutup seimbang, respektif terhadap string
        let depth = 0;
        let end = -1;
        let inStr = false;
        let esc = false;
        for (let j = start; j < t.length; j++) {
          const c = t[j];
          if (esc) { esc = false; continue; }
          if (c === "\\") { esc = true; continue; }
          if (c === '"') inStr = !inStr;
          if (inStr) continue;
          if (c === "{") depth++;
          else if (c === "}") { depth--; if (depth === 0) { end = j; break; } }
        }
        if (end === -1) continue;
        try {
          return JSON.parse(t.slice(start, end + 1));
        } catch {
          // config rusak → coba script berikutnya
        }
      }
      return null;
    },

    /** Cari nilai atribut (src/data-src/currentSrc) yang berupa URL http(s). */
    srcOf(img) {
      const candidates = [
        img.currentSrc,
        img.src,
        img.getAttribute("src"),
        img.dataset && (img.dataset.src || img.dataset.lazySrc ||
          img.dataset.original || img.dataset.url),
      ];
      for (const c of candidates) {
        if (c && /^https?:/i.test(c)) return c;
      }
      return null;
    },

    allSrcOf(img) {
      const out = new Set();
      const push = (v) => {
        if (v && /^https?:/i.test(v)) out.add(v);
      };
      push(img.currentSrc);
      push(img.src);
      push(img.getAttribute("src"));
      push(img.getAttribute("data-src"));
      push(img.getAttribute("data-lazy-src"));
      push(img.getAttribute("data-original"));
      push(img.getAttribute("data-url"));
      push(img.getAttribute("data-echo"));
      if (img.dataset) {
        for (const k of Object.keys(img.dataset)) {
          if (/src|lazy|url|original|image/i.test(k)) push(img.dataset[k]);
        }
      }
      // srcset: ambil URL pertama
      const ss = img.getAttribute("srcset") || img.getAttribute("data-srcset");
      if (ss) push(ss.split(",")[0].trim().split(" ")[0]);
      return [...out];
    },

    /** Elemen gambar khas iklan/UI yang harus dibuang. */
    isJunk(img) {
      const cls = `${img.className || ""} ${img.id || ""} ${(img.parentElement && img.parentElement.className) || ""}`;
      if (/\b(logo|icon|banner|avatar|ads?|advert|thumb|emoji|badge|sponsor)\b/i.test(cls)) return true;

      const alts = `${img.alt || ""} ${img.title || ""}`;
      if (/\b(logo|icon|banner|avatar|emoji)\b/i.test(alts)) return true;

      // Cek URL: aset UI & iklan sering punya nama file khas. Termasuk
      // "fav.png" dan "<namasitus>-<hash>.png" (logo situs) yang tampil
      // berukuran besar sehingga bisa lolos filter dimensi.
      const src = helpers.preferredSrcOf(img) || "";
      if (/\/(?:opening|promo|banner|ads?|sponsor|placeholder|loading|logo|favicon|avatar|sprite|watermark)[^/]*\.(?:webp|png|jpe?g|gif|svg)/i.test(src)) {
        return true;
      }
      // nama file diawali fav/logo/icon di mana pun (mis. /uploads/2020/12/fav.png)
      const filename = (src.split("?")[0].split("/").pop() || "");
      if (/^(?:fav|favicon|logo|icon|sprite|placeholder)[-_a-z0-9]*\.(?:png|svg|webp|ico|jpe?g)$/i.test(filename)) {
        return true;
      }
      // aset dari folder tema/asset situs, bukan folder gambar chapter
      if (/\/(?:wp-content\/(?:themes|plugins)|asset[s]?|static|template)\//i.test(src)) return true;

      return false;
    },

    /** Gambar dengan ukuran wajar untuk halaman komik (atau belum ter-decode). */
    looksLikePage(img) {
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      if (!w || !h) return true; // lazy & belum termuat → beri kesempatan
      if (w < 200 || h < 200) return false;
      return w / h <= 4; // tolak banner sangat lebar
    },

    /**
     * Satu URL paling mewakili untuk sebuah <img>.
     * Atribut data-* (URL asli) diprioritaskan di atas `src`, karena `src`
     * sering berisi placeholder atau URL dari server gambar alternatif.
     */
    preferredSrcOf(img) {
      const dataAttrs = [
        "data-src",
        "data-lazy-src",
        "data-original",
        "data-url",
        "data-echo",
      ];
      for (const a of dataAttrs) {
        const v = img.getAttribute(a);
        if (v && /^https?:/i.test(v)) return v;
      }
      if (img.dataset) {
        for (const k of Object.keys(img.dataset)) {
          const v = img.dataset[k];
          if (/src|lazy|url|original|image/i.test(k) && v && /^https?:/i.test(v)) return v;
        }
      }
      if (img.currentSrc && /^https?:/i.test(img.currentSrc)) return img.currentSrc;
      if (img.src && /^https?:/i.test(img.src)) return img.src;

      const ss = img.getAttribute("srcset") || img.getAttribute("data-srcset");
      if (ss) {
        const first = ss.split(",")[0].trim().split(" ")[0];
        if (/^https?:/i.test(first)) return first;
      }
      return null;
    },

    /**
     * Kumpulkan URL gambar dari atribut bernomor (`id="3"`, `data-page="3"`).
     * Dijamin SATU URL per nomor halaman — penting karena sebagian situs
     * menyimpan URL di `data-src` sementara `src` berisi host lain
     * (fitur ganti server), sehingga tanpa dedupe halaman bisa dobel.
     */
    collectNumbered(selector = "img") {
      const byPage = new Map(); // nomor halaman -> URL
      document.querySelectorAll(selector).forEach((img) => {
        const raw = img.getAttribute("data-page") || img.getAttribute("data-index") || img.id;
        const n = parseInt(raw, 10);
        if (!Number.isFinite(n) || byPage.has(n)) return;

        const preferred = helpers.preferredSrcOf(img);
        if (preferred) byPage.set(n, preferred);
      });
      if (!byPage.size) return [];
      return [...byPage.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    },

    /**
     * Scan DOM umum sebagai fallback: semua <img> + gambar background CSS.
     * `minArea` = luas piksel minimum (0 untuk gambar lazy yang belum termuat).
     */
    scanDomImages({ minArea = 200 * 200 } = {}) {
      const candidates = [];

      document.querySelectorAll("img").forEach((img) => {
        if (helpers.isJunk(img)) return;
        if (!helpers.looksLikePage(img)) return;
        const w = img.naturalWidth || img.width || 0;
        const h = img.naturalHeight || img.height || 0;
        if (w && h && w * h < minArea) return;
        // satu URL per <img> — kalau src & data-src beda host (ganti server),
        // hanya ambil yang paling mewakili agar halaman tidak dobel.
        const best = helpers.preferredSrcOf(img);
        if (best) candidates.push(best);
      });

      // gambar via CSS background-image pada container besar
      document.querySelectorAll('div[style*="background-image"], [data-bg]').forEach((el) => {
        const style = el.getAttribute("style") || "";
        const attr = el.getAttribute("data-bg") || "";
        const m = /url\(["']?(https?:[^"')]+)["']?\)/.exec(style) || /^https?:/.exec(attr);
        if (!m) return;
        const r = el.getBoundingClientRect();
        if (r.height > 300 && r.width > 150) candidates.push(m[1].startsWith("http") ? m[1] : m[0]);
      });

      return helpers.dropOutlierDirectories(candidates);
    },

    /**
     * Buang gambar yang "menyimpang" dari mayoritas.
     *
     * Halaman chapter biasanya menyimpan semua halaman di SATU direktori CDN
     * (mis. /media/123/chapter-428/). Logo, banner, dan aset situs hampir selalu
     * berada di direktori lain (/wp-content/uploads/...). Nama file sering tidak
     * membantu karena logonya bisa dinamai sesuai nama situsnya sendiri.
     *
     * Aturan: kalau ada satu direktori yang menampung ≥60% kandidat, buang
     * kandidat dari direktori lain. Kalau tidak ada mayoritas jelas, kembalikan
     * semua (jangan sampai memotong chapter yang memang multi-CDN).
     */
    dropOutlierDirectories(urls) {
      if (urls.length < 4) return urls;

      const dirOf = (u) => {
        try {
          const p = new URL(u).pathname;
          return p.slice(0, p.lastIndexOf("/") + 1);
        } catch {
          return "";
        }
      };

      const counts = new Map();
      for (const u of urls) {
        const d = dirOf(u);
        counts.set(d, (counts.get(d) || 0) + 1);
      }

      const [topDir, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      if (!topDir || topCount / urls.length < 0.6) return urls;

      const kept = urls.filter((u) => dirOf(u) === topDir);
      // jaring pengaman: hanya terapkan kalau masih menyisakan cukup halaman
      return kept.length >= 3 ? kept : urls;
    },

    /**
     * Buang URL duplikat / non-http dan beri urutan yang stabil.
     *
     * Dedupe memakai "identitas gambar" = nama file tanpa query, karena
     * sebagian situs menyajikan halaman yang SAMA dari beberapa host mirror
     * (mis. Komikindo: bukansiapasiapa.lol & amatipolanyatirudesainnya.lol).
     * Tanpa ini satu halaman bisa muncul 2x di PDF.
     */
    clean(urls) {
      const seen = new Set();
      const out = [];
      for (const u of urls || []) {
        if (!u || !/^https?:/i.test(u)) continue;
        const key = helpers.imageIdentity(u);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(u);
      }
      return out;
    },

    /**
     * Identitas sebuah URL gambar, dipakai untuk mendeteksi duplikat.
     *
     * Masalah yang harus diselesaikan bersamaan:
     *  1. Sebagian situs menyajikan halaman yang SAMA dari beberapa host mirror
     *     (Komikindo: bukansiapasiapa.lol & amatipolanyatirudesainnya.lol).
     *     Nama filenya identik, host berbeda → harus dianggap satu.
     *  2. Sebagian situs membungkus gambar lewat proxy, sehingga SEMUA URL
     *     hanya berbeda di query string, mis. /proxy/image?url=<url-asli>.
     *     Nama filenya sama semua ("image") → tanpa query, semua halaman
     *     jadi satu.
     *
     * Aturan:
     *  - nama file spesifik (panjang, bukan nama generik) → pakai nama file
     *    saja, supaya mirror host tetap terdeteksi sebagai duplikat.
     *  - nama file generik (proxy, index, img, handler, dsb.) atau sangat pendek
     *    → WAJIB sertakan query string, karena di situlah pembeda halamannya.
     */
    imageIdentity(url) {
      try {
        const u = new URL(url);
        const base = u.pathname.split("/").filter(Boolean).pop() || u.pathname;

        // Nama file yang tidak membedakan halaman: terlalu pendek, atau khas
        // endpoint proxy/handler.
        const genericName =
          base.length < 12 ||
          /^(?:image|img|image-?proxy|img-?proxy|proxy|handler|serve|file|load|view|page|photo|thumb|imageproxy)\.[a-z0-9]+$/i.test(base);

        // Query yang membedakan: buang parameter pelacak yang tidak mengubah
        // isi gambar, sisanya dipertahankan.
        const skip = /^(?:utm_|fbclid|gclid|_ga|ref|source|from)$/i;
        const params = [...u.searchParams.entries()]
          .filter(([k]) => !skip.test(k))
          .sort(([a], [b]) => a.localeCompare(b));
        const query = params.map(([k, v]) => `${k}=${v}`).join("&");

        if (genericName) {
          // Nama file tidak unik → host + path + query adalah identitasnya
          return `${u.hostname}${u.pathname}?${query}`;
        }
        return base;
      } catch {
        return url;
      }
    },

    /**
     * Urutkan URL gambar sesuai posisi vertikal elemennya di halaman.
     * Dipakai untuk opsi "urutkan sesuai posisi di halaman".
     */
    sortByDomPosition(urls) {
      const pos = new Map(); // url -> koordinat Y dokumen
      document.querySelectorAll("img").forEach((img) => {
        const top = img.getBoundingClientRect().top + window.scrollY;
        helpers.allSrcOf(img).forEach((u) => {
          if (!pos.has(u) || pos.get(u) > top) pos.set(u, top);
        });
      });
      const rank = (u) => (pos.has(u) ? pos.get(u) : Number.MAX_SAFE_INTEGER);
      return [...urls].sort((a, b) => rank(a) - rank(b));
    },

    /** Tunggu sampai semua <img> mencapai kondisi complete (atau timeout). */
    waitImages(timeoutMs = 12000) {
      const pending = () => [...document.images].filter((i) => !i.complete);
      if (!pending().length) return Promise.resolve();
      return new Promise((resolve) => {
        const started = Date.now();
        const timer = setInterval(() => {
          if (!pending().length || Date.now() - started > timeoutMs) {
            clearInterval(timer);
            resolve();
          }
        }, 300);
      });
    },

    /** Scroll ke bawah bertahap agar lazy-load jalan, lalu kembali ke atas. */
    async scrollToBottom({ stepMs = 320, maxSteps = 80 } = {}) {
      let last = -1;
      let stable = 0;
      for (let i = 0; i < maxSteps; i++) {
        window.scrollBy(0, Math.max(400, window.innerHeight * 0.9));
        await new Promise((r) => setTimeout(r, stepMs));
        const h = document.documentElement.scrollHeight;
        const atBottom = window.scrollY + window.innerHeight >= h - 60;
        if (atBottom && h === last) {
          if (++stable >= 2) break;
        } else {
          stable = 0;
        }
        last = h;
      }
      window.scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 400));
    },
  };

  window.__Chapter2Pdf = Chapter2Pdf;
  window.__Chapter2Pdf.helpers = helpers;
})();
