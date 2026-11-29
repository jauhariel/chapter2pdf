// Popup: deteksi situs → scan gambar → ambil gambar → buat PDF.

import { CONTENT_FILES } from "../shared/sites.js";
import { sleep } from "../shared/util.js";
import { checkForUpdate } from "../shared/update-check.js";
import { buildIssueDraft } from "../shared/report.js";
import {
  t,
  applyI18n,
  initI18n,
  setPreference,
  currentPreference,
} from "../shared/i18n.js";

const $ = (id) => document.getElementById(id);

const scanBtn = $("scanBtn");
const downloadBtn = $("downloadBtn");
const statusRow = $("statusRow");
const statusEl = $("status");
const statusIcon = $("statusIcon");
const progressWrap = $("progressWrap");
const bar = $("bar");
const progressText = $("progressText");
const autoScrollEl = $("autoScroll");
const naturalOrderEl = $("naturalOrder");
const qualityEl = $("quality");
const siteBadge = $("siteBadge");
const siteDot = $("siteDot");
const detectMeta = $("detectMeta");
const versionEl = $("version");
const versionTextEl = $("versionText");
const updateBanner = $("updateBanner");
const updateTextEl = $("updateText");
const reportBtn = $("reportBtn");
const langSelect = $("langSelect");

let scanned = []; // URL gambar hasil scan
let scannedSite = null;
let scannedFallbacks = {}; // url utama -> [url cadangan, ...]

// Konteks terakhir, dipakai untuk mengisi laporan masalah otomatis.
const lastRun = {
  mode: null,        // "detect" | "scan" | "download"
  error: null,       // pesan error terakhir
  siteId: null,
  siteLabel: null,
  pageUrl: null,
  isChapterPage: null,
  pageCount: 0,
  expected: 0,
};

// ---------- UI helpers ----------

const STATUS_ICONS = {
  idle: "#i-idle",
  busy: "#i-busy",
  ok: "#i-ok",
  error: "#i-error",
};

/**
 * @param {string} msg
 * @param {"idle"|"busy"|"ok"|"error"} state
 */
function setStatus(msg, state = "idle") {
  statusEl.textContent = msg;
  statusRow.dataset.state = state;
  statusIcon.setAttribute("href", STATUS_ICONS[state] || STATUS_ICONS.idle);
}

/** Progress bar berbasis persentase (0–100). */
function setProgress(done, total, label) {
  progressWrap.hidden = false;
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  bar.style.width = pct + "%";
  progressText.textContent = pct === 100 ? label : `${pct}% · ${label}`;
}

function hideProgress() {
  progressWrap.hidden = true;
  bar.style.width = "0%";
  progressText.textContent = "";
}

/**
 * @param {string} label   nama situs / status
 * @param {"known"|"unknown"|"busy"} state
 * @param {string} [meta]  baris keterangan di bawah
 */
function setSite(label, state, meta) {
  siteBadge.textContent = label;
  siteDot.dataset.state = state;
  if (meta !== undefined) detectMeta.textContent = meta;
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function sendToTab(tabId, message) {
  return chrome.tabs.sendMessage(tabId, message);
}

/** Inject semua content script (registry → adapter → main). Aman dipanggil berulang. */
async function injectContentScripts(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: CONTENT_FILES,
  });
}

async function ensureContentScript(tabId) {
  try {
    await sendToTab(tabId, { type: "PING" });
  } catch {
    await injectContentScripts(tabId);
    await sleep(200);
    await sendToTab(tabId, { type: "PING" });
  }
}

/** Deteksi adapter saat popup dibuka (tanpa scan). */
async function detectSite() {
  setSite(t("detecting"), "busy", t("detectingMeta"));
  try {
    const tab = await getActiveTab();
    lastRun.mode = "detect";
    lastRun.pageUrl = tab && tab.url ? tab.url : null;

    if (!tab || !/^https?:/i.test(tab.url || "")) {
      setSite(t("notWebPage"), "unknown", t("notWebPageMeta"));
      return;
    }

    await ensureContentScript(tab.id);
    const info = await sendToTab(tab.id, { type: "SITE_INFO" });

    if (!info || !info.ok) {
      setSite(t("unrecognized"), "unknown", t("unrecognizedMeta"));
      return;
    }

    lastRun.siteId = info.site || null;
    lastRun.siteLabel = info.siteLabel || null;
    lastRun.isChapterPage = info.isChapterPage !== false;

    if (info.isChapterPage === false) {
      setSite(`${info.siteLabel}`, "unknown", t("notChapterPageMeta"));
      return;
    }

    if (info.site && info.site !== "generic") {
      setSite(info.siteLabel, "known", t("adapterReady"));
    } else {
      setSite(t("genericSite"), "unknown", t("genericSiteMeta"));
    }
  } catch {
    setSite(t("unrecognized"), "unknown", t("detectFailedMeta"));
  }
}

// ---------- Scan ----------
scanBtn.addEventListener("click", async () => {
  scanBtn.disabled = true;
  downloadBtn.disabled = true;
  scanned = [];
  scannedSite = null;
  scannedFallbacks = {};
  hideProgress();

  try {
    const tab = await getActiveTab();
    lastRun.mode = "scan";
    lastRun.error = null;
    lastRun.pageCount = 0;
    lastRun.expected = 0;

    if (!tab || !/^https?:/i.test(tab.url || "")) {
      lastRun.error = "Tab bukan halaman web";
      setStatus(t("tabNotWeb"), "error");
      return;
    }
    lastRun.pageUrl = tab.url;

    setStatus(t("scanning"), "busy");
    const payload = {
      type: "SCAN_IMAGES",
      autoScroll: autoScrollEl.checked,
      naturalOrder: naturalOrderEl.checked,
    };

    let res;
    try {
      res = await sendToTab(tab.id, payload);
    } catch {
      // content script belum ada di tab ini → inject lalu coba lagi
      await injectContentScripts(tab.id);
      await sleep(300);
      res = await sendToTab(tab.id, payload);
    }

    if (!res || !res.ok) throw new Error((res && res.error) || t("scanFailed"));

    scanned = res.urls || [];
    scannedSite = res.site || null;
    scannedFallbacks = res.fallbacks || {};
    lastRun.siteId = scannedSite;
    lastRun.siteLabel = res.siteLabel || null;
    lastRun.pageCount = scanned.length;
    lastRun.expected = res.expected || 0;
    if (res.siteLabel) {
      setSite(res.siteLabel, scannedSite === "generic" ? "unknown" : "known");
    }

    if (scanned.length === 0) {
      lastRun.error = "Tidak ada gambar ditemukan";
      setStatus(t("nothingFound"), "error");
      return;
    }

    if (res.expected && scanned.length < res.expected) {
      lastRun.error = `Hanya ${scanned.length} dari ${res.expected} halaman terdeteksi`;
      setStatus(t("pagesPartial", [String(scanned.length), String(res.expected)]), "error");
    } else {
      setStatus(t("pagesReady", [String(scanned.length)]), "ok");
    }

    downloadBtn.disabled = false;
  } catch (e) {
    lastRun.error = e.message;
    setStatus(e.message, "error");
  } finally {
    scanBtn.disabled = false;
  }
});

// ---------- Download + PDF ----------
downloadBtn.addEventListener("click", async () => {
  if (scanned.length === 0) return;
  downloadBtn.disabled = true;
  scanBtn.disabled = true;
  lastRun.mode = "download";
  lastRun.error = null;

  try {
    const tab = await getActiveTab();
    lastRun.pageUrl = tab.url;
    const title = buildTitle(tab.title, scannedSite);

    setStatus(t("fetchingPages", ["0", String(scanned.length)]), "busy");
    setProgress(0, scanned.length, t("ofPages", [String(scanned.length)]));

    // Prioritas: fetch dari konteks halaman (referer & cookie benar),
    // fallback ke service worker yang menyuntik header Referer via DNR.
    const images = [];
    const failed = [];

    for (let i = 0; i < scanned.length; i++) {
      const url = scanned[i];
      let dataUrl = null;

      try {
        const res = await sendToTab(tab.id, { type: "FETCH_IMAGE_PAGE", url });
        if (res && res.ok) dataUrl = res.dataUrl;
      } catch {
        // content script tidak merespons (mis. halaman berpindah) → pakai background
      }

      if (!dataUrl && tab.url) {
        dataUrl = await fetchImageViaBackground(url, tab.url);
      }

      // Host utama gagal → coba URL cadangan dari adapter (mirror domain).
      // Situs seperti Komikindo menyajikan halaman yang sama dari beberapa host
      // yang berganti-ganti, jadi ini sering menyelamatkan halaman.
      if (!dataUrl) {
        const backups = scannedFallbacks[url] || [];
        for (const backup of backups) {
          try {
            const res = await sendToTab(tab.id, { type: "FETCH_IMAGE_PAGE", url: backup });
            if (res && res.ok) { dataUrl = res.dataUrl; break; }
          } catch {
            // lanjut ke cadangan berikutnya
          }
          if (!dataUrl && tab.url) {
            dataUrl = await fetchImageViaBackground(backup, tab.url);
          }
          if (dataUrl) break;
        }
      }

      if (dataUrl) images.push(dataUrl);
      else failed.push(i + 1);

      setProgress(i + 1, scanned.length, t("ofPages", [String(scanned.length)]));
    }

    if (images.length === 0) throw new Error(t("allFetchFailed"));

    setStatus(t("buildingPdf", [String(images.length)]), "busy");
    setProgress(100, 100, t("buildingPdfShort"));

    const resp = await chrome.runtime.sendMessage({
      type: "BUILD_PDF",
      images,
      title,
      quality: qualityEl.value,
    });
    if (!resp || !resp.ok) throw new Error((resp && resp.error) || t("pdfFailed"));

    setProgress(100, 100, t("doneShort"));
    const size = resp.sizeBytes ? ` · ${(resp.sizeBytes / 1048576).toFixed(1)} MB` : "";
    if (failed.length) {
      setStatus(
        t("savedWithFailures", [resp.filename, size, String(failed.length), failed.join(", ")]),
        "error"
      );
    } else {
      setStatus(t("saved", [resp.filename, size]), "ok");
    }
    scanned = [];
    downloadBtn.disabled = true;
  } catch (e) {
    lastRun.error = e.message;
    setStatus(e.message, "error");
    hideProgress();
  } finally {
    scanBtn.disabled = false;
  }
});

/** Judul file: judul tab, dibersihkan. */
function buildTitle(tabTitle, site) {
  let title = (tabTitle || "chapter").replace(/[\\/:*?"<>|]+/g, "_").trim();
  if (site && site !== "generic" && !title.toLowerCase().includes(site)) {
    // nama situs di belakang judul supaya file dari situs berbeda tidak tertukar
    title = `${title} [${site}]`;
  }
  return title.slice(0, 110) || "chapter";
}

function fetchImageViaBackground(url, pageUrl) {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(null), 45000);
    chrome.runtime.sendMessage({ type: "FETCH_IMAGE", url, pageUrl }, (resp) => {
      clearTimeout(timeout);
      resolve(resp && resp.ok ? resp.dataUrl : null);
    });
  });
}

// ---------- init ----------
function currentVersion() {
  try {
    return chrome.runtime.getManifest().version;
  } catch {
    return "0.0.0";
  }
}

function showVersion() {
  const v = currentVersion();
  versionTextEl.textContent = "v" + v;
}

/**
 * Cek versi terbaru lalu tampilkan banner kalau ada update.
 * Kegagalan jaringan tidak ditampilkan sebagai error — hanya tidak muncul.
 */
async function refreshUpdateStatus({ force = false } = {}) {
  versionEl.disabled = true;
  try {
    const res = await checkForUpdate(currentVersion(), { force });
    versionEl.disabled = false;

    if (res.status === "update") {
      updateTextEl.textContent = t("updateAvailable", [res.latest]);
      updateBanner.hidden = false;
      versionEl.title = `v${res.current} — ${t("updateAvailable", [res.latest])}`;
    } else if (res.status === "latest") {
      updateBanner.hidden = true;
      versionEl.title = `v${res.current} — versi terbaru`;
    } else {
      // status tidak diketahui (offline / rate limit)
      updateBanner.hidden = true;
      versionEl.title = `v${res.current} — gagal memeriksa update`;
    }
  } catch {
    versionEl.disabled = false;
    versionEl.title = t("detectFailedMeta");
  }
}

// Klik versi = paksa cek ulang (abaikan cache)
versionEl.addEventListener("click", () => refreshUpdateStatus({ force: true }));

// ---------- Lapor masalah ----------
/**
 * Buka GitHub Issues dengan laporan yang sudah terisi: judul, langkah
 * mengulang, dan diagnostik (versi, situs, adapter, pesan error).
 * Tidak ada data yang terkirim otomatis — pengguna menekan "Submit" di GitHub.
 */
reportBtn.addEventListener("click", () => {
  const draft = buildIssueDraft({
    version: currentVersion(),
    siteId: lastRun.siteId,
    siteLabel: lastRun.siteLabel,
    pageUrl: lastRun.pageUrl,
    mode: lastRun.mode,
    error: lastRun.error,
    pageCount: lastRun.pageCount,
    expected: lastRun.expected,
    isChapterPage: lastRun.isChapterPage,
  });

  chrome.tabs.create({ url: draft.url });
});

// ---------- Pemilih bahasa ----------
async function syncLangSelect() {
  langSelect.value = currentPreference();
}

/**
 * Ganti bahasa: simpan pilihan, muat ulang kamus, lalu terapkan ke UI.
 * Teks dinamis (deteksi situs, status) diisi ulang agar ikut berganti.
 */
async function changeLanguage(value) {
  await setPreference(value);
  applyI18n(document);
  await syncLangSelect();

  // Teks yang diisi lewat JS perlu disegarkan manual
  lastRun.error = null;
  await detectSite();
  refreshUpdateStatus();
  setStatus(t("idleHint"), "idle");
}

langSelect.addEventListener("change", () => changeLanguage(langSelect.value));

// ---------- init ----------
async function init() {
  // i18n harus siap sebelum teks apa pun ditampilkan, karena pilihan bahasa
  // pengguna bisa berbeda dari locale browser.
  await initI18n();
  applyI18n(document);
  await syncLangSelect();

  showVersion();
  detectSite();
  refreshUpdateStatus();
}

init();
