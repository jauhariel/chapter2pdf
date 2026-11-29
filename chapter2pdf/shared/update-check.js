// Pemeriksa versi terbaru dari GitHub Releases.
//
// Dipakai popup untuk memberi tahu kalau ada versi baru.
//
// Catatan desain:
//  - Hasil disimpan di chrome.storage.local dan dipakai ulang selama
//    CACHE_TTL_MS. Popup sering dibuka-tutup; tanpa cache kita bisa kena
//    rate limit GitHub (60 request/jam per IP untuk permintaan tanpa token).
//  - Kalau jaringan gagal / API menolak, fungsi mengembalikan status
//    "unknown" — bukan error. Riwayat: cek update tidak boleh mengganggu
//    fungsi utama extension.
//  - Repo & nama file aset dipusatkan di sini, tidak tersebar di popup.

const REPO = "jauhariel/chapter2pdf";
const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const RELEASES_PAGE = `https://github.com/${REPO}/releases/latest`;

const CACHE_KEY = "updateCheck";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 jam

/** Bandingkan dua versi semver sederhana (major.minor.patch). */
export function compareVersions(a, b) {
  const parse = (v) =>
    String(v || "")
      .replace(/^v/i, "")
      .split(".")
      .map((n) => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

function readCache() {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.get(CACHE_KEY, (data) => {
        resolve(data && data[CACHE_KEY] ? data[CACHE_KEY] : null);
      });
    } catch {
      resolve(null);
    }
  });
}

function writeCache(value) {
  try {
    chrome.storage.local.set({ [CACHE_KEY]: value });
  } catch {
    // cache bersifat opsional — abaikan kegagalan
  }
}

/**
 * Ambil info versi terbaru.
 *
 * @param {string} currentVersion versi yang sedang terpasang (dari manifest)
 * @param {{force?: boolean}} [opts] force = abaikan cache
 * @returns {Promise<{
 *   status: "latest"|"update"|"unknown",
 *   current: string,
 *   latest: string|null,
 *   url: string,
 *   checkedAt: number|null,
 *   cached: boolean
 * }>}
 */
export async function checkForUpdate(currentVersion, { force = false } = {}) {
  const base = {
    current: currentVersion,
    latest: null,
    url: RELEASES_PAGE,
    checkedAt: null,
    cached: false,
  };

  // 1) pakai cache kalau masih segar
  if (!force) {
    const cache = await readCache();
    if (cache && Date.now() - (cache.checkedAt || 0) < CACHE_TTL_MS) {
      return { ...base, ...evaluate(currentVersion, cache.latest), cached: true };
    }
  }

  // 2) ambil dari GitHub
  try {
    const resp = await fetch(API_URL, {
      headers: { Accept: "application/vnd.github+json" },
    });

    if (!resp.ok) {
      // 403/429 = rate limit; 404 = belum ada Release.
      // Pakai cache lama kalau ada, supaya info terakhir tetap bisa ditampilkan.
      const cache = await readCache();
      if (cache) return { ...base, ...evaluate(currentVersion, cache.latest), cached: true };
      return { ...base, status: "unknown" };
    }

    const json = await resp.json();
    const latest = String(json.tag_name || "").replace(/^v/i, "") || null;
    const checkedAt = Date.now();

    writeCache({ latest, checkedAt });
    return { ...base, ...evaluate(currentVersion, latest), checkedAt };
  } catch {
    // offline / diblokir / DNS gagal
    const cache = await readCache();
    if (cache) return { ...base, ...evaluate(currentVersion, cache.latest), cached: true };
    return { ...base, status: "unknown" };
  }
}

/** Tentukan status berdasarkan perbandingan versi. */
function evaluate(currentVersion, latest) {
  if (!latest) return { status: "unknown", latest: null };
  const cmp = compareVersions(currentVersion, latest);
  return { status: cmp < 0 ? "update" : "latest", latest };
}

export { RELEASES_PAGE };
