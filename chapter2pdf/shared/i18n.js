// Lapisan i18n: terjemahan dari chrome.i18n + pemilih bahasa manual.
//
// Latar belakang:
//   chrome.i18n.getMessage() HANYA mengikuti locale UI browser dan tidak bisa
//   dipaksa memakai locale lain. Akibatnya pengguna yang browsernya berbahasa
//   Inggris selalu mendapat UI Inggris, walau situs yang didukung mayoritas
//   berbahasa Indonesia.
//
// Solusinya dua lapis:
//   1. chrome.i18n  → sumber teks untuk locale yang dicocokkan Chrome
//   2. fetch file   → membaca _locales/<lang>/messages.json langsung, dipakai
//                     saat pengguna memilih bahasa yang berbeda dari browser
//
// Pilihan pengguna disimpan di chrome.storage.local dengan kunci "uiLang":
//   "auto"  → ikuti browser (default)
//   "id"    → paksa Indonesia
//   "en"    → paksa Inggris

const STORAGE_KEY = "uiLang";
const LANGS = ["id", "en"];
const FALLBACK_LANG = "id";

let override = "auto";          // pilihan tersimpan
let activeLang = null;          // locale yang sedang benar-benar dipakai
let table = null;               // kamus dari file, hanya saat override aktif

/** Bahasa UI browser (dasar kode, mis. "en" dari "en-US"). */
export function browserLang() {
  try {
    return (chrome.i18n.getUILanguage() || "en").split("-")[0].toLowerCase();
  } catch {
    return "en";
  }
}

/** Bahasa yang dipakai kalau pengguna memilih "auto". */
export function detectedLang() {
  const b = browserLang();
  return LANGS.includes(b) ? b : FALLBACK_LANG;
}

/** Pilihan pengguna saat ini: "auto" | "id" | "en". */
export function currentPreference() {
  return override;
}

/** Bahasa yang sedang aktif untuk teks. */
export function currentLang() {
  return activeLang || detectedLang();
}

function readStored() {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.get(STORAGE_KEY, (d) => resolve(d && d[STORAGE_KEY] ? d[STORAGE_KEY] : "auto"));
    } catch {
      resolve("auto");
    }
  });
}

/** Muat kamus dari file locale (dipakai saat override bukan "auto"). */
async function loadTable(lang) {
  try {
    const url = chrome.runtime.getURL(`_locales/${lang}/messages.json`);
    const resp = await fetch(url);
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    const raw = await resp.json();
    const map = {};
    for (const [k, v] of Object.entries(raw)) {
      map[k] = { message: v.message, placeholders: v.placeholders || null };
    }
    return map;
  } catch {
    return null; // gagal → jatuh kembali ke chrome.i18n
  }
}

/**
 * Siapkan i18n. Panggil sekali sebelum applyI18n().
 * @param {string} [forced] paksa nilai tertentu (dipakai saat ganti bahasa)
 * @returns {Promise<string>} bahasa aktif
 */
export async function initI18n(forced) {
  override = forced !== undefined ? forced : await readStored();
  table = null;

  const detected = detectedLang();
  activeLang = override === "auto"
    ? detected
    : (LANGS.includes(override) ? override : detected);

  // Kamus manual diperlukan kalau locale aktif berbeda dari locale browser,
  // karena chrome.i18n tidak bisa dipaksa memakai locale lain.
  //
  // Ini juga menutup kasus browser berbahasa di luar id/en (mis. Jepang):
  // Chrome sebenarnya akan jatuh ke default_locale, tapi kita tidak bergantung
  // pada rantai fallback internal Chrome.
  //
  // Kalau pemuatan gagal, activeLang TIDAK direset — biarkan t() mencoba
  // chrome.i18n. Lebih baik teks dari locale browser daripada bahasa berubah
  // diam-diam tanpa sepengetahuan pengguna.
  if (activeLang !== browserLang()) {
    table = await loadTable(activeLang);
  }
  return activeLang;
}

/** Simpan pilihan lalu muat ulang bahasanya. */
export async function setPreference(value) {
  const v = value === "auto" || LANGS.includes(value) ? value : "auto";
  try {
    chrome.storage.local.set({ [STORAGE_KEY]: v });
  } catch {
    // penyimpanan gagal → tetap berlaku untuk sesi ini
  }
  return initI18n(v);
}

/**
 * Ambil pesan terjemahan.
 * Urutan: kamus manual (kalau ada) → chrome.i18n → key itu sendiri.
 *
 * @param {string} key      nama pesan di messages.json
 * @param {string[]} [subs] nilai untuk placeholder $1, $2, ...
 */
export function t(key, subs) {
  // 1) kamus manual untuk locale yang dipaksa
  if (table) {
    const entry = table[key];
    if (entry) return fillPlaceholders(entry, subs);
  }
  // 2) chrome.i18n (locale browser)
  try {
    const msg = chrome.i18n.getMessage(key, subs);
    if (msg) return msg;
  } catch {
    // chrome.i18n tidak tersedia (mis. pengujian di luar extension)
  }
  // 3) fallback: tampilkan key agar kekurangan terjemahan terlihat saat dites,
  //    bukan diam-diam kosong.
  return key;
}

/**
 * Ganti placeholder bergaya Chrome dengan nilai.
 *
 * Kamus manual tidak melewati chrome.i18n, jadi placeholder harus diisi
 * sendiri. Dua bentuk yang dipakai di messages.json:
 *   $1$, $2$            → posisi langsung ke argumen
 *   $COUNT$, $FILENAME$ → dipetakan lewat objek `placeholders`
 *
 * @param {{message: string, placeholders: object|null}} entry
 * @param {string[]|string} [subs]
 */
function fillPlaceholders(entry, subs) {
  const list = subs === undefined ? [] : Array.isArray(subs) ? subs : [subs];

  return entry.message.replace(/\$([A-Za-z0-9_]+)\$/g, (whole, name) => {
    // bentuk $1$
    if (/^\d+$/.test(name)) return list[+name - 1] ?? "";

    // bentuk $NAME$ → cari di placeholders, mis. { count: { content: "$1" } }
    const spec = entry.placeholders && entry.placeholders[name.toLowerCase()];
    if (spec) {
      const idx = parseInt(String(spec.content).replace(/\$/g, ""), 10);
      if (Number.isFinite(idx)) return list[idx - 1] ?? "";
    }
    return ""; // placeholder tak dikenal → kosongkan, jangan tampilkan mentah
  });
}

/**
 * Isi semua elemen bertanda data-i18n di dalam root.
 * Mendukung:
 *   data-i18n="key"         -> textContent
 *   data-i18n-title="key"   -> atribut title
 *   data-i18n-aria="key"    -> atribut aria-label
 */
export function applyI18n(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    const msg = t(key);
    if (msg && msg !== key) el.textContent = msg;
  });

  root.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    const msg = t(key);
    if (msg && msg !== key) el.title = msg;
  });

  root.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    const key = el.getAttribute("data-i18n-aria");
    const msg = t(key);
    if (msg && msg !== key) el.setAttribute("aria-label", msg);
  });

  // Bahasa dokumen, dipakai untuk hyphenation & pembaca layar
  try {
    document.documentElement.lang = currentLang();
  } catch {
    // abaikan
  }
}

export { LANGS };
