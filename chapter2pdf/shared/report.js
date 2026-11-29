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

import { t } from "./i18n.js";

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

  // Judul: ringkas dan menyebut situs supaya mudah ditelusuri.
  // Contoh: "[Bug] Scan gagal di Komiku" / "[Bug] Scan failed on Komiku"
  const site = ctx.siteLabel && ctx.siteLabel !== t("genericSite") ? ctx.siteLabel : null;
  let title;
  if (!site) {
    title = t("issueTitleNoSite");
  } else {
    const key =
      ctx.mode === "download" ? "issueTitlePdf"
      : ctx.mode === "scan" ? "issueTitleScan"
      : "issueTitleGeneric";
    title = t(key, [site]);
  }

  const lines = [];
  lines.push(t("issueWhatHappened"));
  lines.push("");
  lines.push(t("issueWhatHint"));
  lines.push("");
  lines.push(t("issueSteps"));
  lines.push("");
  lines.push(t("issueStep1"));
  lines.push(t("issueStep2"));
  lines.push(t("issueStep3"));
  lines.push(t("issueStep4"));
  lines.push("");
  lines.push(t("issueDiag"));
  lines.push("");
  lines.push("```");
  lines.push(`${pad(t("issueFieldVersion"))}: v${ctx.version || "?"}`);
  lines.push(`${pad(t("issueFieldBrowser"))}: Chrome ${chromeVer ? chromeVer[1] : "?"} · ${os}`);
  if (host) lines.push(`${pad(t("issueFieldSite"))}: ${host}`);
  lines.push(
    `${pad(t("issueFieldAdapter"))}: ` +
      (ctx.siteId ? `${ctx.siteLabel} (${ctx.siteId})` : t("issueNoAdapter"))
  );
  if (ctx.isChapterPage === false) {
    lines.push(`${pad(t("issueFieldPageType"))}: ${t("issueNotChapter")}`);
  } else if (ctx.isChapterPage === true) {
    lines.push(`${pad(t("issueFieldPageType"))}: ${t("issueIsChapter")}`);
  }
  if (typeof ctx.pageCount === "number") {
    let scan = `${pad(t("issueFieldScan"))}: ${ctx.pageCount} ${t("issuePagesUnit")}`;
    if (ctx.expected && ctx.expected !== ctx.pageCount) {
      scan += ` ${t("issueShouldBe", [String(ctx.expected)])}`;
    }
    lines.push(scan);
  }
  if (ctx.error) {
    lines.push(`${pad(t("issueFieldError"))}: ${truncate(oneLine(ctx.error), 300)}`);
  }
  lines.push("```");
  lines.push("");
  lines.push(t("issueScreenshotHint"));

  let body = lines.join("\n");
  if (body.length > MAX_BODY) body = body.slice(0, MAX_BODY) + "\n…";

  const url =
    `${ISSUE_URL}?title=${encodeURIComponent(title)}` +
    `&body=${encodeURIComponent(body)}` +
    `&labels=${encodeURIComponent("bug")}`;

  return {
    url,
    body,
    preview: `v${ctx.version || "?"} · ${host || "—"}`,
  };
}

/**
 * Ratakan label kolom diagnostik agar titik dua sejajar di blok kode.
 * Lebar dihitung dari label terpanjang yang mungkin, bukan tetap, supaya
 * tetap rapi di bahasa apa pun.
 */
const PAD_WIDTH = 12;
function pad(label) {
  return label.length >= PAD_WIDTH ? label : label + " ".repeat(PAD_WIDTH - label.length);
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
