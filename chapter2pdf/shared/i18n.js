// Lapisan i18n tipis di atas chrome.i18n.
//
// Bahasa mengikuti setting browser secara otomatis (Chrome memilih dari
// _locales berdasarkan locale UI). Tidak ada pemilih bahasa manual.
//
// Pemakaian:
//   t("scanPage")                          -> "Scan halaman" / "Scan page"
//   t("pagesReady", ["17"])                -> "17 halaman siap disimpan."
//   applyI18n(document)                    -> isi semua [data-i18n] di halaman

/**
 * Ambil pesan terjemahan.
 * @param {string} key      nama pesan di messages.json
 * @param {string[]} [subs] nilai untuk placeholder $1, $2, ...
 * @returns {string} teks terjemahan, atau key itu sendiri kalau tidak ada
 */
export function t(key, subs) {
  try {
    const msg = chrome.i18n.getMessage(key, subs);
    if (msg) return msg;
  } catch {
    // chrome.i18n tidak tersedia (mis. saat pengujian di luar extension)
  }
  // Fallback: tampilkan key agar kekurangan terjemahan terlihat saat dites,
  // bukan diam-diam kosong.
  return key;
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
    document.documentElement.lang = chrome.i18n.getUILanguage().split("-")[0];
  } catch {
    // abaikan
  }
}
