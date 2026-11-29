// Penyusun laporan masalah (bug report).
//
// Tujuan: pelapor tidak perlu menyalin informasi teknis secara manual.
// Kita kumpulkan konteks yang benar-benar dibutuhkan untuk men-debug, lalu
// susun sebagai body GitHub Issue yang sudah terisi.
//
// Prinsip privasi:
//  - Hanya hostname situs yang dikirim, BUKAN URL lengkap (URL chapter bisa
//    memuat slug yang mengidentifikasi bacaan seseorang).
//  - Tidak ada cookie, isi halaman, atau data pribadi.
//  - Pengguna melihat pratinjau sebelum membuka GitHub — tidak ada yang
//    terkirim otomatis.

const REPO = "jauhariel/chapter2pdf";
const ISSUE_URL = `https://github.com/${REPO}/issues/new`;

/** Batas panjang body URL GitHub (praktisnya ~8000 char aman). */
const MAX_BODY = 6000;

/**
 * @param {object} ctx
 * @param {string} ctx.version      versi extension terpasang
 * @param {string} [ctx.siteId]     id adapter (mis. "komiku") atau null
 * @param {string} [ctx.siteLabel]  label adapter (mis. "Komiku")
 * @param {string} [ctx.pageUrl]    URL halaman aktif (hanya hostname dipakai)
 * @param {string} [ctx.mode]       "scan" | "download" | "detect" | null
 * @param {string} [ctx.error]      pesan error yang muncul
 * @param {number} [ctx.pageCount]  jumlah halaman hasil scan
 * @param {number} [ctx.expected]   jumlah halaman yang seharusnya
 * @param {boolean} [ctx.isChapterPage]
 * @returns {{ url: string, body: string, preview: string }}
 */
export function buildIssueDraft(ctx = {}) {
  const host = hostnameOf(ctx.pageUrl);
  const ua = navigator.userAgent || "";
  const chromeVer = /Chrome\/([\d.]+)/.exec(ua);
  const os = detectOS(ua);

  // Judul: ringkas dan menyebut situs supaya mudah ditelusuri
  const sitePart = ctx.siteLabel && ctx.siteLabel !== "Umum" ? ` di ${ctx.siteLabel}` : "";
  const what = ctx.mode === "download" ? "Gagal membuat PDF" : ctx.mode === "scan" ? "Scan gagal" : "Masalah";
  const title = `[Bug] ${what}${sitePart}`;

  const lines = [];
  lines.push("## Apa yang terjadi");
  lines.push("");
  lines.push("<!-- Jelaskan di sini: apa yang kamu harapkan, dan apa yang terjadi. -->");
  lines.push("");
  lines.push("## Langkah mengulang");
  lines.push("");
  lines.push("1. Buka halaman chapter");
  lines.push("2. Klik ikon Chapter2PDF");
  lines.push("3. Klik Scan halaman / Simpan sebagai PDF");
  lines.push("4. …");
  lines.push("");
  lines.push("## Diagnostik otomatis");
  lines.push("");
  lines.push("```");
  lines.push(`Chapter2PDF : v${ctx.version || "?"}`);
  lines.push(`Browser     : Chrome ${chromeVer ? chromeVer[1] : "?"} · ${os}`);
  if (host) lines.push(`Situs       : ${host}`);
  lines.push(`Terdeteksi  : ${ctx.siteId ? `${ctx.siteLabel} (${ctx.siteId})` : "tidak ada adapter"}`);
  if (ctx.isChapterPage === false) lines.push("Halaman     : BUKAN halaman chapter");
  else if (ctx.isChapterPage === true) lines.push("Halaman     : halaman chapter");
  if (typeof ctx.pageCount === "number") {
    lines.push(
      `Hasil scan  : ${ctx.pageCount} halaman` +
        (ctx.expected && ctx.expected !== ctx.pageCount ? ` (seharusnya ${ctx.expected})` : "")
    );
  }
  if (ctx.error) {
    lines.push(`Pesan error : ${truncate(oneLine(ctx.error), 300)}`);
  }
  lines.push("```");
  lines.push("");
  lines.push("<!-- Screenshot popup sangat membantu. Tempel di sini kalau ada. -->");

  let body = lines.join("\n");
  if (body.length > MAX_BODY) body = body.slice(0, MAX_BODY) + "\n…";

  const url =
    `${ISSUE_URL}?title=${encodeURIComponent(title)}` +
    `&body=${encodeURIComponent(body)}` +
    `&labels=${encodeURIComponent("bug")}`;

  return { url, body, preview: `v${ctx.version || "?"} · ${host || "situs tidak dikenal"}` };
}

/** Ambil hanya hostname; URL lengkap tidak pernah dikirim. */
function hostnameOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

function oneLine(s) {
  return String(s || "").replace(/\s+/g, " ").trim();
}

function truncate(s, n) {
  return s.length > n ? s.slice(0, n) + "…" : s;
}

function detectOS(ua) {
  if (/Windows NT 10/.test(ua)) return "Windows";
  if (/Mac OS X/.test(ua)) return "macOS";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Linux/.test(ua)) return "Linux";
  if (/Android/.test(ua)) return "Android";
  return "OS tidak dikenal";
}

export { ISSUE_URL };
