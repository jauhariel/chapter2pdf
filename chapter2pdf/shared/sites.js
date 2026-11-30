// Daftar file content script yang di-inject ke halaman saat user menekan Scan.
//
// URUTAN PENTING:
//   1. registry  → membuat Chapter2Pdf + helper
//   2. adapter   → masing-masing mendaftarkan diri (urutan = prioritas)
//   3. generic   → WAJIB paling akhir di antara adapter (fallback semua situs)
//   4. main      → listener pesan, harus terakhir
//
// Menambah platform baru:
//   1) buat file di content/adapters/<nama>.js
//   2) tambahkan path-nya di array ini, SEBELUM generic
export const CONTENT_FILES = [
  "content/registry.js",
  "content/adapters/doujindesu.js",
  "content/adapters/komiku.js",
  "content/adapters/komikindo.js",
  "content/adapters/shinigami.js",
  "content/adapters/voratoon.js",
  "content/adapters/kiryuu.js",
  "content/adapters/mangadex.js",
  "content/adapters/weebcentral.js",
  "content/adapters/mangapill.js",
  "content/adapters/mgeko.js",
  "content/adapters/mangaread.js",
  "content/adapters/generic.js",
  "content/main.js",
];
