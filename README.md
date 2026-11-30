# Chapter2PDF

**Save a comic chapter as a single PDF.** A Chrome extension that grabs every
image on the chapter page you have open and combines them into one clean PDF,
ready to read offline.

No more copying image URLs one by one, no extra apps needed.

> **Bahasa Indonesia?** Lihat [bagian Bahasa Indonesia](#bahasa-indonesia) di bawah.

---

## English

### What makes it different

**1. Dedicated adapters for major sites — and it still works elsewhere.**

Popular sites each have their own structure, so each is handled separately.
The result: accurate output, correct page order, and a page count that matches
what the site reports:

| Site | How images are found | Test result |
|---|---|---|
| **Komiku** (komiku.org) | `data-src` attribute + page number in `id` | 17/17 pages |
| **Shinigami** (shinigami.to, *.shinigami.mx) | the site's own REST API | 10/10 pages |
| **Komikindo** (komikindo.ch) | `/media/…/chapter-…/` path + `data-fallbacks` | 19/19 pages |
| **VoraToon** (voratoon.co) | `img` under `/wp-content/img/` + number from `alt` | 23/23 pages |
| **Kiryuu** (v7.kiryuu.to) | `[data-image-data]` container + number from filename | 71/71 pages |
| **MangaDex** (mangadex.org) | the site's own `at-home/server` API | 12/12, 20/20 pages |
| **Weeb Central** (weebcentral.com) | the site's own `chapter-images` endpoint | 15/15, 17/17, 24/24 pages |
| **Mangapill** (mangapill.com) | `img.js-page[data-src]` + page number from `alt` | 15/15, 38/38 pages |
| **Mgeko** (mgeko.cc) | `img.mgr-page` + `/comic/<slug>/chapter-<n>/` path | 96/96, 114/114 pages |
| **Manga Read** (mangaread.org) | `.reading-content` + `img[id="image-N"]` | 17/17, 49/49 pages |
| **Doujindesu** | `ts_reader` reader config | accurate |

Sites without a dedicated adapter **still work** through the generic adapter:
the extension scans image elements on the page, filters out ads and logos, and
orders them correctly — and it holds up even on chapter pages packed with
banners.

> In short: major sites get precise handling, everything else is still
> salvageable. If a site doesn't come out right, a dedicated adapter can be
> added in a single file — see the
> [documentation](chapter2pdf/README.en.md#adding-a-new-site).

**2. Ads, logos, and banners are filtered out automatically.**
Many comic sites inject gambling banners between pages. The extension discards
anything that isn't a story page based on size, aspect ratio, filename, and
storage directory — so your PDF contains only the pages.

**3. Lazy-loading is handled.**
Modern sites only load images as you scroll. The extension auto-scrolls first
so every page is captured, not just what's visible on screen.

**4. PDF quality is selectable.**
From full resolution (default) down to a compact version to save space. WebP
and AVIF images are converted correctly.

**5. Report problems right from the popup.**
A **Report a problem** button opens GitHub Issues with the report already
filled in: version, site, adapter, and error message included — no need to copy
technical details by hand. Only the site hostname is included, never the full
chapter URL.

**6. Lightweight and local.**
Everything runs in your browser. No middleman server, no account, and no data
sent anywhere. Images are fetched only from the site you have open.

### Download

Grab `chapter2pdf-vX.Y.Z.zip` from the
**[latest Releases](https://github.com/jauhariel/chapter2pdf/releases/latest)**
page, then follow the
[installation guide](chapter2pdf/README.en.md#installation).

Quick version:

1. Extract the zip to a permanent folder (don't run it from inside the zip).
2. Open `chrome://extensions`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked**, select the extracted folder (the one with `manifest.json`)

Requires Chrome / Edge / Brave 116 or newer.

### Usage

1. Open a **chapter** page — not a series listing.
2. Click the Chapter2PDF icon in the toolbar.
3. The popup shows the detected site, e.g. `Komiku`.
4. Click **Scan page**, then **Save as PDF**.
5. The PDF is saved to your Downloads folder.

The popup language can be switched in the popup itself (globe icon, bottom-right): **Follow browser**, **Bahasa Indonesia**, or **English**. The choice is remembered.

### Repo structure

```
.
├── chapter2pdf/            ← extension source (this is the folder Chrome loads)
│   ├── manifest.json
│   ├── _locales/           ← UI translations (id, en)
│   ├── content/adapters/   ← one file per site
│   ├── background/         ← service worker
│   ├── offscreen/          ← image processing + jsPDF
│   ├── popup/              ← extension UI
│   └── shared/
├── scripts/
│   ├── package.sh          builds the release zip
│   ├── update.ps1          one-command updater (Windows)
│   └── _zip_build.py       zip helper (correct path separators)
├── dist/                   build output (not committed)
└── LICENSE
```

### For maintainers

```bash
bash scripts/package.sh     # → dist/chapter2pdf-v<version>.zip
```

The version comes from `chapter2pdf/manifest.json`. Full release steps are in
the [extension README](chapter2pdf/README.en.md#for-maintainers-building-a-release).

### License

[MIT](LICENSE). No comic content is bundled in this repo — all rights belong to
the respective publishers and scanlation groups. Use for personal purposes and
support the original works at their official sources.

---

## Bahasa Indonesia

**Simpan chapter komik jadi satu file PDF.** Extension Chrome yang mengambil
semua gambar pada halaman chapter yang sedang kamu buka, lalu menggabungkannya
menjadi satu PDF yang rapi dan siap dibaca offline.

Tidak perlu copy-paste URL gambar satu per satu, tidak perlu aplikasi tambahan.

### Yang bikin beda

**1. Ada adapter khusus untuk situs besar — dan tetap jalan di situs lain.**

Situs populer punya struktur yang khas, jadi penanganannya dipisah per situs.
Hasilnya akurat, urutannya benar, dan jumlah halaman cocok dengan yang tertera
di situs:

| Situs | Cara ambil gambar | Hasil uji |
|---|---|---|
| **Komiku** (komiku.org) | atribut `data-src` + nomor halaman di `id` | 17/17 halaman |
| **Shinigami** (shinigami.to, *.shinigami.mx) | REST API resmi situs | 10/10 halaman |
| **Komikindo** (komikindo.ch) | path `/media/…/chapter-…/` + `data-fallbacks` | 19/19 halaman |
| **VoraToon** (voratoon.co) | `img` path `/wp-content/img/` + nomor dari `alt` | 23/23 halaman |
| **Kiryuu** (v7.kiryuu.to) | wadah `[data-image-data]` + nomor dari nama file | 71/71 halaman |
| **MangaDex** (mangadex.org) | API resmi `at-home/server` | 12/12, 20/20 halaman |
| **Weeb Central** (weebcentral.com) | endpoint `chapter-images` situs | 15/15, 17/17, 24/24 halaman |
| **Mangapill** (mangapill.com) | `img.js-page[data-src]` + nomor dari `alt` | 15/15, 38/38 halaman |
| **Mgeko** (mgeko.cc) | `img.mgr-page` + path `/comic/<slug>/chapter-<n>/` | 96/96, 114/114 halaman |
| **Manga Read** (mangaread.org) | `.reading-content` + `img[id="image-N"]` | 17/17, 49/49 halaman |
| **Doujindesu** | config pembaca `ts_reader` | akurat |

Situs yang belum punya adapter **tetap bisa dipakai** lewat adapter umum:
extension memindai elemen gambar di halaman, memfilter iklan dan logo, lalu
menyusunnya berurutan — dan tetap berfungsi pada halaman chapter yang penuh
banner.

> Ringkasnya: situs besar hasilnya presisi, situs lain tetap bisa diselamatkan.
> Kalau ada situs yang hasilnya kurang pas, adapter khusus bisa ditambah dalam
> satu file — panduannya ada di
> [dokumentasi](chapter2pdf/README.md#menambah-situs-baru).

**2. Iklan, logo, dan banner disaring otomatis.**
Banyak situs komik menyisipkan banner judi di antara gambar. Extension membuang
gambar yang bukan halaman komik berdasarkan ukuran, rasio, nama file, dan
direktori penyimpanan — sehingga PDF-mu hanya berisi halaman cerita.

**3. Lazy-load ditangani.**
Situs modern baru memuat gambar saat di-scroll. Extension melakukan auto-scroll
lebih dulu agar semua halaman terambil, bukan hanya yang terlihat di layar.

**4. Kualitas PDF bisa dipilih.**
Mulai dari resolusi penuh (default) sampai versi kompak untuk hemat ruang.
Format WebP dan AVIF otomatis dikonversi dengan benar.

**5. Lapor masalah langsung dari popup.**
Ada tombol **Laporkan masalah** yang membuka GitHub Issues dengan laporan
sudah terisi: versi, situs, adapter, dan pesan error ikut serta — tidak perlu
menyalin informasi teknis manual. Hanya hostname situs yang disertakan, bukan
URL chapter lengkap.

**6. Ringan dan lokal.**
Semua proses berjalan di browser-mu. Tidak ada server perantara, tidak ada
akun, dan tidak ada data yang dikirim ke mana pun. Gambar hanya diambil dari
situs yang sedang kamu buka.

### Download

Ambil file `chapter2pdf-vX.Y.Z.zip` dari halaman
**[Releases terbaru](https://github.com/jauhariel/chapter2pdf/releases/latest)**,
lalu ikuti [panduan instalasi](chapter2pdf/README.md#instalasi).

Ringkasnya:

1. Ekstrak zip ke folder permanen (jangan jalankan dari dalam zip).
2. Buka `chrome://extensions`
3. Aktifkan **Developer mode** (kanan atas)
4. Klik **Load unpacked**, pilih folder hasil ekstrak (yang berisi `manifest.json`)

Butuh Chrome / Edge / Brave versi 116 ke atas.

### Cara pakai

1. Buka halaman **chapter** — bukan halaman daftar komik.
2. Klik ikon Chapter2PDF di toolbar.
3. Popup menunjukkan situs yang terdeteksi, misal `Komiku`.
4. Klik **Scan halaman**, lalu **Simpan sebagai PDF**.
5. PDF tersimpan di folder Download.

Bahasa popup bisa diganti langsung dari popup (ikon globe di kanan bawah): **Ikuti browser**, **Bahasa Indonesia**, atau **English**. Pilihan diingat.

### Struktur repo

```
.
├── chapter2pdf/            ← source extension (folder inilah yang di-load Chrome)
│   ├── manifest.json
│   ├── _locales/           ← terjemahan UI (id, en)
│   ├── content/adapters/   ← satu file per situs
│   ├── background/         ← service worker
│   ├── offscreen/          ← pemrosesan gambar + jsPDF
│   ├── popup/              ← tampilan extension
│   └── shared/
├── scripts/
│   ├── package.sh          membuat zip rilis
│   ├── update.ps1          updater sekali-jalan (Windows)
│   └── _zip_build.py       helper zip (path separator yang benar)
├── dist/                   hasil build (tidak di-commit)
└── LICENSE
```

### Untuk maintainer

```bash
bash scripts/package.sh     # → dist/chapter2pdf-v<versi>.zip
```

Versi diambil dari `chapter2pdf/manifest.json`. Detail langkah rilis ada
di [README extension](chapter2pdf/README.md#untuk-maintainer-membuat-rilis).

### Lisensi

[MIT](LICENSE). Tidak ada konten komik yang dibundel di repo ini — semua hak
milik penerbit dan grup scanlation masing-masing. Gunakan untuk keperluan
pribadi, dan dukung karya aslinya di sumber resmi.
