# Chapter2PDF — Komik ke PDF

> 🇬🇧 [English version](README.en.md)

Extension Chrome (Manifest V3) untuk mengambil semua gambar satu chapter dari
berbagai situs komik, lalu menggabungkannya menjadi satu file PDF.

Situs yang didukung saat ini:

| Situs | Adapter | Sumber gambar |
|---|---|---|
| Doujindesu | `doujindesu` | config `ts_reader.run({...})` |
| Komiku (komiku.org) | `komiku` | `img.ww[data-src]` + nomor di `id` |
| Komikindo (komikindo.ch) | `komikindo` | `.chapter-image` + path `/media/<id>/chapter-<n>/` |
| Shinigami (shinigami.to / *.shinigami.mx) | `shinigami` | REST API `chapter/detail` |
| VoraToon (voratoon.co / 13.voratoon.com) | `voratoon` | `img` path `/wp-content/img/` + nomor dari `alt` |
| Kiryuu (v7.kiryuu.to) | `kiryuu` | wadah `[data-image-data]` + nomor dari nama file |
| MangaDex (mangadex.org) | `mangadex` | REST API `at-home/server` |
| Weeb Central (weebcentral.com) | `weebcentral` | endpoint `chapter-images` |
| Mangapill (mangapill.com) | `mangapill` | `img.js-page[data-src]` + nomor dari `alt` |
| Mgeko (mgeko.cc) | `mgeko` | `img.mgr-page` + path `/comic/<slug>/chapter-<n>/` |
| Manga Read (mangaread.org) | `mangaread` | `.reading-content` + `img[id="image-N"]` |
| Situs lain | `generic` | fallback otomatis (scan DOM) |

**Adapter khusus** (sebelas situs pertama) memberi hasil presisi: urutan dan
jumlah halaman dijamin sesuai sumbernya.

**Adapter umum** (`generic`) berlaku untuk semua situs lain dan mencoba empat
strategi berurutan:

1. **atribut bernomor** (`id`, `data-page`) — urutan paling akurat
2. **`alt="Page N"`** — untuk pembaca yang memberi nomor di atribut alt
3. **scan DOM** — semua `<img>` + `background-image`, dengan filter iklan/logo
   berdasarkan ukuran, rasio, nama file, dan direktori penyimpanan
4. **API internal situs** — untuk SPA yang tidak menaruh `<img>` di HTML sama
   sekali. Hanya dicoba pada pola URL `/komik/read/<slug>/<chapter>`, dan hanya
   kalau tiga strategi di atas menghasilkan kurang dari 2 gambar.

Tidak menjamin sempurna untuk situs dengan struktur tidak lazim (mis. gambar
dirender ke `<canvas>`), tapi sudah terpakai di mayoritas situs komik.

### Dua jebakan umum yang sudah ditangani

**Gambar lewat image proxy.** Sebagian situs membungkus gambar dengan proxy
sendiri, sehingga semua URL hanya berbeda di query string:

```
https://cdn.situs.test/proxy/image?url=https%3A%2F%2Fimg.asal.test%2F...1_part1.webp
https://cdn.situs.test/proxy/image?url=https%3A%2F%2Fimg.asal.test%2F...1_part2.webp
```

Nama filenya sama semua. Tanpa memperhitungkan query string, seluruh halaman
dianggap duplikat dan hasilnya jadi **1 halaman**. Sekarang dedupe menyertakan
query saat nama file generik, tetapi tetap mengabaikan query untuk nama file
spesifik supaya mirror host tetap terdeteksi sebagai duplikat.

**SPA tanpa `<img>` di HTML.** Sebagian situs merender gambar sepenuhnya lewat
JavaScript, sehingga HTML awal berisi 0 `<img>`. Deteksi API pada strategi ke-4
menutup kasus ini.

---

## Instalasi

Extension ini **tidak dipasang lewat Chrome Web Store**, jadi dipasang secara
manual (*load unpacked*). Butuh **Chrome / Edge / Brave versi 116+**.

### Dari file rilis (cara termudah)

1. Buka halaman
   **[Releases terbaru](https://github.com/jauhariel/chapter2pdf/releases/latest)**.
2. Unduh file `chapter2pdf-vX.Y.Z.zip` pada rilis terbaru.
3. **Ekstrak** zip tersebut ke folder permanen, misal:
   ```
   C:\Users\<nama>\Extensions\chapter2pdf\
   ```
   > Jangan jalankan langsung dari dalam file zip — Chrome butuh folder asli,
   > dan folder itu **jangan dipindah/dihapus** selama extension dipakai.

   Setelah diekstrak, folder tersebut harus langsung berisi `manifest.json`
   (bukan `chapter2pdf/chapter2pdf/manifest.json`).
4. Buka `chrome://extensions` di address bar.
5. Aktifkan **Developer mode** (toggle di kanan atas).
6. Klik **Load unpacked**, lalu pilih folder hasil ekstrak tadi.
7. Ikon Chapter2PDF muncul di toolbar. Kalau tidak terlihat, klik ikon
   puzzle 🧩 lalu pin extension-nya.

### Dari source (untuk development)

```bash
git clone https://github.com/jauhariel/chapter2pdf.git
```

Lalu di `chrome://extensions` → **Load unpacked** → pilih folder
`chapter2pdf` (folder yang berisi `manifest.json`).

### Update ke versi baru

Extension ini **bisa memberi tahu sendiri** kalau ada versi baru.

**Cara tahu ada versi baru.** Buka popup — di kanan atas ada nomor versi yang
sedang terpasang (mis. `v1.2.0`):

- Ada versi baru → muncul banner hijau **"Versi X.Y.Z tersedia"** dengan tombol
  **Unduh** yang langsung membuka halaman Releases terbaru.
- Sudah terbaru → tidak ada banner. Arahkan kursor ke nomor versi untuk melihat
  keterangannya.
- Gagal memeriksa (offline / diblokir) → tidak ada banner, keterangan di
  tooltip menyebut gagal memeriksa. Fungsi utama tetap berjalan seperti biasa.

Klik nomor versi untuk **memaksa cek ulang** (melewati cache). Pemeriksaan
otomatis dibatasi sekali per 6 jam agar tidak kena rate limit GitHub; hasilnya
disimpan di `chrome.storage.local`.

> Pemeriksaan update hanya memanggil `GET api.github.com/repos/.../releases/latest`
> tanpa mengirim data apa pun tentang kamu. Kalau tidak diinginkan, hapus baris
> `import { checkForUpdate }` dan pemanggilan `refreshUpdateStatus()` di
> `popup/popup.js`, lalu hapus `shared/update-check.js`. Extension tetap
> berfungsi penuh tanpa modul itu.

**Langkah update.** Extension tidak bisa memperbarui dirinya sendiri (dipasang
manual, bukan lewat Web Store), jadi satu langkah tetap perlu dilakukan manual.
Ada dua cara:

**Cara otomatis (Windows, disarankan).** Jalankan script updater dari root repo:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\update.ps1
```

Script ini memeriksa rilis terbaru, mengunduh, memvalidasi, lalu menimpa folder
extension. Pilihan lain:

```powershell
# hanya memeriksa, tidak mengubah apa pun
powershell -ExecutionPolicy Bypass -File scripts\update.ps1 -CheckOnly

# folder extension di lokasi lain
powershell -ExecutionPolicy Bypass -File scripts\update.ps1 -Target "C:\Users\Me\Extensions\chapter2pdf"

# paksa pasang walau versi sama / lebih lama
powershell -ExecutionPolicy Bypass -File scripts\update.ps1 -Force
```

Setelah script selesai, buka `chrome://extensions` dan klik **reload** (⟳) pada
card Chapter2PDF. Langkah itu tidak bisa diotomatiskan — Chrome hanya memuat
ulang extension saat tombol reload diklik atau browser dijalankan ulang.

Yang diamankan script ini:
- Memvalidasi isi zip **sebelum** menyentuh folder lama (manifest harus valid
  dan memang milik Chapter2PDF).
- Mencadangkan folder lama; kalau pemasangan gagal, folder dipulihkan otomatis.
- Menolak menurunkan versi kecuali diberi `-Force`.
- **File pribadimu tidak dihapus.** Hanya file yang memang bagian dari
  extension yang dibersihkan; file lain di folder itu dilaporkan dan
  dibiarkan apa adanya.

**Cara manual.** Unduh zip terbaru → timpa isi folder lama hasil ekstrak →
klik **reload** pada card extension.

**Dari source.** `git pull` → klik **reload** pada card extension.

Setelah mengubah kode apa pun, **reload wajib dilakukan** — termasuk setelah
menambah adapter baru. Kalau popup masih menampilkan perilaku lama, tutup popup
lalu buka lagi.

**Cek versi terpasang.** Nomor versi di popup diambil langsung dari
`manifest.json`. Kamu juga bisa melihatnya di card extension pada
`chrome://extensions`.

### Kalau gagal dipasang

| Gejala | Penyebab & solusi |
|---|---|
| "Manifest file is missing or unreadable" | Folder yang dipilih salah. Pilih folder yang **langsung** berisi `manifest.json`. |
| "Could not load javascript ... for script" | Ada file yang hilang saat ekstrak, atau struktur folder diubah. Ekstrak ulang dari zip. |
| Extension hilang setelah Chrome ditutup | Folder extension dipindah/dihapus. Pasang ulang dari folder permanen. |
| "This extension may have been corrupted" | Versi Chrome terlalu lama. Perbarui Chrome ke 116+. |
| Popup kosong / tidak merespons | Reload extension, lalu tutup-buka popup. |

Chrome akan menampilkan peringatan "extension ini bisa membaca data di semua
situs" — itu wajar karena extension perlu mengakses halaman komik dan CDN
gambarnya. Lihat [Izin (permissions)](#izin-permissions) untuk rinciannya.

---

## Cara pakai

1. Buka halaman **chapter** (bukan halaman daftar komik).
2. Klik ikon extension.
3. Badge di atas menunjukkan adapter yang terdeteksi (mis. `Komiku`).
4. **Scan gambar** → **Download & buat PDF**.
5. PDF tersimpan di folder Download dengan nama judul halaman.

Opsi di popup:

- **Lazy-load: scroll otomatis dulu** — perlu untuk situs yang memuat gambar
  saat di-scroll (Komiku, Doujindesu). Matikan kalau gambar sudah termuat semua.
- **Urutkan sesuai posisi di halaman** — mengurutkan ulang berdasarkan posisi
  vertikal elemen di DOM. Berguna kalau urutan hasil scan terasa acak.
- **Kualitas & ukuran PDF**
  - `Asli` — resolusi penuh. JPEG/PNG ditanam tanpa re-encode; WebP di-encode
    ulang ke JPEG 95% (jsPDF tidak punya decoder WebP yang andal).
  - `Tinggi` / `Seimbang` / `Kompak` — batasi dimensi (1600/1200/900 px) dan
    kualitas JPEG (90/80/70%).

---

## Ganti bahasa tampilan

Di kanan bawah popup ada pemilih bahasa kecil (ikon globe) dengan tiga pilihan:

- **Ikuti browser** (default) — memakai bahasa UI browser
- **Bahasa Indonesia** — paksa Indonesia
- **English** — paksa Inggris

Pilihan disimpan di `chrome.storage.local`, jadi tetap berlaku saat popup
dibuka lagi.

Ini perlu ada karena `chrome.i18n.getMessage()` **selalu mengikuti locale
browser dan tidak bisa dipaksa**. Tanpa pemilih ini, pengguna yang browsernya
berbahasa Inggris tidak akan pernah bisa memakai tampilan Indonesia.

Cara kerjanya:

- Pada mode **Ikuti browser**, teks diambil lewat `chrome.i18n` (mekanisme asli).
- Saat bahasa pilihan berbeda dari bahasa browser, `shared/i18n.js` membaca
  `_locales/<bahasa>/messages.json` langsung dan mengisi placeholder sendiri.

**Yang tidak bisa diubah:** nama dan deskripsi extension di
`chrome://extensions` selalu mengikuti locale browser — keduanya dibaca Chrome
saat extension dimuat, jadi tidak bisa diubah saat berjalan.

**Menambah bahasa lain:** salin `_locales/en/` menjadi `_locales/<kode>/`,
terjemahkan bagian `message`, lalu tambahkan kodenya ke array `LANGS` di
`shared/i18n.js` agar muncul di pemilih bahasa.

---

## Struktur file

```
chapter2pdf/
├── manifest.json               konfigurasi extension
├── README.md
│
├── background/                 service worker (tidak punya DOM)
│   ├── service-worker.js       routing pesan + orkestrasi PDF
│   ├── referer-fetch.js        fetch gambar + header Referer via DNR
│   └── offscreen-host.js       buka/tutup dokumen offscreen
│
├── content/                    dijalankan di halaman web (classic script)
│   ├── registry.js             inti: daftar adapter + helper bersama
│   ├── main.js                 listener pesan (PING/SCAN/FETCH)
│   └── adapters/
│       ├── doujindesu.js
│       ├── komiku.js
│       ├── komikindo.js       path /media/ + data-fallbacks
│       ├── shinigami.js       berbasis API (SPA, tanpa DOM gambar)
│       ├── voratoon.js        img /wp-content/img/ + nomor dari alt
│       ├── kiryuu.js          wadah [data-image-data] + nomor file
│       ├── mangadex.js        berbasis API (at-home/server)
│       ├── weebcentral.js     berbasis endpoint (chapter-images)
│       ├── mangapill.js       img.js-page[data-src] + nomor dari alt
│       ├── mgeko.js           img.mgr-page + path /comic/<slug>/chapter-<n>/
│       ├── mangaread.js       .reading-content + img[id="image-N"]
│       └── generic.js          fallback, didaftarkan paling akhir
│
├── offscreen/                  tempat jsPDF & canvas berjalan
│   ├── offscreen.html
│   ├── offscreen.js            jembatan pesan
│   └── pdf-builder.js          logika gambar → PDF
│
├── popup/                      UI
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
│
├── shared/                     dipakai popup + background (ES module)
│   ├── sites.js                daftar file content script (urutan penting)
│   ├── util.js                 sanitizeFilename, sleep, blobToDataUrl
│   ├── update-check.js         cek versi terbaru dari GitHub Releases
│   └── report.js               penyusun draft laporan masalah
│
├── lib/
│   └── jspdf.umd.min.js
└── icons/
```

### Kenapa `content/` tidak pakai `import`

File di `content/` di-inject lewat `chrome.scripting.executeScript`, yang
menjalankannya sebagai **classic script**, bukan ES module. Karena itu:

- Jangan pakai `import`/`export` di `content/**`.
- Komunikasi antar-file lewat global `window.__Chapter2Pdf`.
- Urutan file di `shared/sites.js` **penting**: registry dulu, adapter, lalu main.

`background/` dan `popup/` boleh memakai ES module (sudah dikonfigurasi di
`manifest.json` dan tag `<script type="module">`).

### Alur data

```
popup.js
  │ executeScript(content/*)         ← inject adapter
  │ sendMessage SCAN_IMAGES
  ▼
content/main.js → adapter.collect()  → daftar URL gambar
  ▲
  │ popup minta FETCH_IMAGE_PAGE per URL (fetch di konteks halaman:
  │ cookie & referer asli ikut, jadi lolos hotlink protection)
  │ kalau gagal → background FETCH_IMAGE (header Referer disuntik via DNR)
  ▼
background/service-worker.js → offscreen → pdf-builder.js → jsPDF
  ▼
chrome.downloads.download()
```

---

## Menambah situs baru

Ini bagian utamanya: **satu file per situs**.

### 1. Buat `content/adapters/namasitus.js`

```js
(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  G.register({
    id: "namasitus",
    label: "Nama Situs",
    autoScroll: true,

    // true kalau adapter ini menangani halaman tersebut
    match(url) {
      return /(^|\.)namasitus\.com$/i.test(url.hostname);
    },

    // kembalikan { urls, method, expected? }
    async collect() {
      const urls = h.clean(h.collectNumbered("img.page"));
      return { urls, method: "img.page" };
    },
  });
})();
```

### 2. Daftarkan di `shared/sites.js`

```js
export const CONTENT_FILES = [
  "content/registry.js",
  "content/adapters/doujindesu.js",
  "content/adapters/komiku.js",
  "content/adapters/komikindo.js",
  "content/adapters/shinigami.js",
  "content/adapters/voratoon.js",
  "content/adapters/kiryuu.js",
  "content/adapters/namasitus.js",   // ← tambahkan di sini
  "content/adapters/generic.js",     // generic harus tetap paling akhir
  "content/main.js",                 // main harus paling akhir
];
```

### 3. Reload extension

`chrome://extensions` → tombol reload pada card extension.

### Helper yang tersedia

Semua ada di `content/registry.js` sebagai `helpers` (`h`):

| Helper | Kegunaan |
|---|---|
| `h.jsonAfter("ts_reader.run(")` | ambil objek JSON dari `<script>` inline, tahan string & nested brace |
| `h.preferredSrcOf(img)` | satu URL paling mewakili (`data-src` > `src` > `srcset`) |
| `h.allSrcOf(img)` | semua kandidat URL dari satu `<img>` |
| `h.srcOf(img)` | URL pertama yang valid |
| `h.collectNumbered(sel)` | kumpulkan URL berurutan lewat `id`/`data-page`, **satu URL per nomor** |
| `h.scanDomImages()` | scan bebas: `<img>` + `background-image` CSS |
| `h.clean(urls)` | buang duplikat & non-http |
| `h.isJunk(img)` | deteksi logo/ikon/banner/ads |
| `h.looksLikePage(img)` | filter ukuran & rasio gambar halaman |
| `h.scrollToBottom()` | auto-scroll untuk lazy-load |
| `h.waitImages(ms)` | tunggu `<img>` selesai dimuat |
| `h.sortByDomPosition(urls)` | urutkan sesuai posisi vertikal di halaman |

### Adapter berbasis API vs DOM

Adapter boleh memilih cara kerjanya:

```js
G.register({
  id: "contoh",
  // Adapter berbasis API: gambar didapat dari endpoint, bukan DOM.
  autoScroll: false,            // → lewati scroll & tunggu gambar
  match(url) { ... },
  async collect() {
    const res = await fetch("https://api.contoh.com/chapter/1");
    return { urls: [...], method: "API", expected: 10 };
  },
});
```

- `autoScroll: false` → registry tidak akan scroll/menunggu `<img>`; lebih cepat
  dan tidak terganggu lazy-load.
- `isChapterPage(url)` (opsional) → kalau mengembalikan `false`, popup
  menampilkan "bukan halaman chapter" dan scan akan gagal dengan pesan jelas.
- Kalau `collect()` melempar error atau menghasilkan 0 URL, adapter berikutnya
  dicoba otomatis (generic terakhir). Jadi adapter API yang gagal tidak
  memblokir fallback DOM.

### Tips debug adapter

1. Buka halaman chapter → DevTools → Console.
2. Cek config mentah situs:
   ```js
   // cari URL gambar di HTML
   [...document.images].map(i => [i.alt, i.id, i.className, i.currentSrc || i.src])
   ```
3. Di Console, setelah popup di-scan sekali, content script sudah terpasang:
   ```js
   __Chapter2Pdf.list()        // adapter terdaftar
   __Chapter2Pdf.find()        // adapter yang dipakai
   await __Chapter2Pdf.find().collect()   // hasil mentah
   ```
4. Kalau `item`/`method` sudah benar tapi jumlah gambar kurang, biasanya karena
   lazy-load: pastikan `autoScroll: true`.

---

## Kalau situsnya berubah

Adapter sengaja dibuat berlapis (config resmi → atribut bernomor → scan DOM),
jadi perubahan kecil tidak langsung merusak semuanya. Yang perlu dicek saat
scan mulai gagal:

**Komiku** — `content/adapters/komiku.js`
- Selector gambar: `PAGE_SELECTOR = "img.ww"` (class `ww` khusus gambar chapter)
- Wadah baca: `CONTAINER_SELECTOR = "#Baca_Komiku"`
- Nomor halaman: atribut `id`
- Total halaman resmi: `.chapterInfo[valueGambar]`

**Doujindesu** — `content/adapters/doujindesu.js`
- Nama host di array `HOSTS` (situs ini sering pindah domain)
- Config pembaca: `ts_reader.run({...})`

**Komikindo** — `content/adapters/komikindo.js`
- Wadah baca: `#Baca_Komik, .chapter-image`
- Filter utama: gambar hanya diterima kalau URL cocok pola
  `/media/<angka>/chapter-<n>/`. Ini yang membuang banner dan aset situs —
  lebih andal daripada mencocokkan nama file (logo Komikindo dinamai sesuai
  nama situsnya sendiri, jadi tidak bisa dikenali dari nama).
- Urutan: kalau **semua** nama file punya akhiran `_001`, `_002`, … maka diurut
  berdasarkan nomor itu. Kalau tidak (sebagian chapter memakai hash acak),
  diurut berdasarkan posisi vertikal di halaman. Keduanya sudah diuji.
- `data-fallbacks` berisi JSON array URL mirror; diteruskan sebagai
  `fallbacksByUrl` dan dipakai popup saat host utama gagal.
- Domain: `komikindo.ch` (utama) plus `komikindo.id/.info/.tv` di array `HOSTS`.

**Shinigami** — `content/adapters/shinigami.js`
- Situs ini **SPA React**: HTML-nya hanya `<div id="root">` kosong, jadi scan DOM
  tidak bisa dipakai. Adapter memanggil REST API:
  ```
  GET https://api.shinigami.io/v1/chapter/detail/{chapterId}
  ```
- Chapter ID diambil dari path halaman: `/chapter/<uuid>`.
- URL gambar = `data.base_url + data.chapter.path + data.chapter.data[i]`
- `data.chapter.data[]` sudah urut sesuai halaman; `data.chapter.dims[]` berisi
  `[lebar, tinggi]` per halaman (berguna untuk cek cepat).
- API mengirim `access-control-allow-origin: *`, jadi bisa di-`fetch` langsung
  dari content script. CDN `cdn.shinigami.gg` tidak mewajibkan Referer.
- **Domain**: `shinigami.to` dan `shinigami.gg` hanya halaman landing; reader
  ada di `s1.shinigami.mx` (angka shard bisa berubah). Adapter mencocokkan
  semua `shinigami.to|gg|mx|io` supaya tahan pindah domain.
- Halaman pertama biasanya **halaman kredit grup scanlation** (800×600) — itu
  bagian resmi chapter, jadi ikut disertakan.

**VoraToon** — `content/adapters/voratoon.js`
- Next.js, server-rendered: gambar chapter sudah ada di HTML, tanpa API terpisah.
- Filter utama: path gambar `/wp-content/img/<huruf>/<judul>/<chapter>-<hash>/`.
  Cover series (`cvr.voratoon.id`), badge, dan ikon tidak memakai path ini.
- Nomor halaman tersedia **di dua tempat** dan konsisten:
  - atribut `alt`: `"Chapter 119 page 7"`
  - awalan nama file: `007-<hash>.jpg`
  Adapter memakai `alt` lebih dulu, lalu nama file sebagai cadangan.
- **CDN `cdn.voratoon.com` mewajibkan Referer** (tanpa itu balasannya 403).
  Fetch dari konteks halaman sudah benar; kalau gagal, jalur background
  menyuntik Referer via DNR. Tidak ada konfigurasi khusus di adapter.
- **Tiga domain berbeda peran:**
  - `voratoon.co` / `13.voratoon.com` → reader (di sinilah chapter dibaca)
  - `voratoon.id` → **halaman gerbang** berisi pilihan domain & panduan VPN/DNS,
    tidak punya gambar chapter. Adapter mengembalikan `isChapterPage: false`
    untuk halaman ini, jadi popup memberi tahu user untuk membuka chapter dulu.
- `isChapterPage` hanya menerima path `/series/<judul>/chapter/<n>`.

**Kiryuu** — `content/adapters/kiryuu.js`
- Pembeda utama: semua gambar halaman ada di dalam **satu wadah**
  `[data-image-data]`. Iklan, logo, dan gif promosi berada di luar wadah,
  jadi filter ini yang paling andal.
- Nomor halaman ada di nama file (`1.jpg`, `2.jpg`, …). Kalau seluruh file
  bernomor, diurutkan berdasarkan nomor; selain itu urutan DOM.
- Gambar tidak memakai lazy-load atribut — semuanya sudah ada di HTML, jadi
  `autoScroll: false` supaya scan lebih cepat.
- CDN `cdn.kiryuu.io` tidak mewajibkan Referer.
- **Dua domain berbeda peran:**
  - `v7.kiryuu.to` → reader (angka versi "v7" bisa berubah; pola host dipakai,
    bukan daftar tetap)
  - `kiryuu.io` → **halaman gerbang** berisi pilihan domain/app, tanpa gambar
    chapter. `isChapterPage` mengembalikan `false` di sini.
- URL chapter: `/manga/<judul>/chapter-<nomor>.<id>/`.

**MangaDex** — `content/adapters/mangadex.js`
- Situs ini SPA, jadi HTML halaman chapter tidak memuat URL gambar sama sekali.
  Adapter memakai API publik resmi — **tidak perlu scroll atau auto-next**,
  karena daftar seluruh halaman dikirim dalam satu respons:
  ```
  GET https://api.mangadex.org/chapter/{chapterId}          → metadata
  GET https://api.mangadex.org/at-home/server/{chapterId}   → daftar halaman
  ```
- Bentuk respons at-home:
  ```
  { baseUrl: "https://<node>.mangadex.network",
    chapter: { hash: "2591970d…",
               data:      ["1-<hash>.png", …],   // kualitas penuh, urut
               dataSaver: ["1-<hash>.jpg", …] }} // kualitas hemat, urut sama
  ```
- URL gambar = `baseUrl + /data/ + hash + / + data[i]`
  (kualitas hemat: `/data-saver/` + `dataSaver[i]`).
- `data` dan `dataSaver` sejajar indeksnya, jadi data-saver diteruskan sebagai
  `fallbacksByUrl` per halaman — kalau node kualitas penuh gagal, popup
  otomatis mengambil versi hemat halaman yang sama.
- Panggilan `chapter/{id}` dilakukan lebih dulu untuk mendeteksi **chapter
  eksternal** (`externalUrl` terisi, mis. One Piece di MANGA Plus atau Solo
  Leveling di Webnovel). Chapter seperti ini tidak punya gambar di MangaDex,
  dan adapter memberi pesan yang menjelaskan itu alih-alih "0 halaman".
- Chapter ID diambil **hanya** dari segmen `/chapter/<uuid>`. Halaman judul
  (`/title/<uuid>`) sengaja tidak lolos, supaya popup menampilkan "bukan
  halaman chapter" dan bukan error API 404.
- `baseUrl` dijamin valid 15 menit — cukup untuk satu scan + unduh.
- CDN gambar tidak mewajibkan Referer, dan `access-control-allow-origin`
  menggemakan Origin pemanggil, jadi fetch dari content script berhasil.
  Jalur background (DNR) tetap tersedia sebagai cadangan.
- Batas at-home 40 permintaan/menit; adapter hanya memakai 2 per scan.

**Weeb Central** — `content/adapters/weebcentral.js`
- Halaman chapter kosong saat HTML awal diterima: `<section id="chapter-images">`
  diisi belakangan oleh Alpine.js. Scan DOM karena itu tidak bisa dipakai.
  Adapter memanggil endpoint yang sama dengan yang dipakai situsnya — **tanpa
  scroll atau auto-next**, seluruh halaman datang dalam satu respons:
  ```
  GET https://weebcentral.com/chapters/{chapterId}/images
      ?is_prev=False&current_page=1&reading_style=long_strip
  ```
- Responsnya **fragmen HTML**, bukan JSON, jadi di-parse lewat `DOMParser`.
- `reading_style` **wajib `long_strip`**. Nilai `page` (mode baca satu halaman)
  mengembalikan 0 gambar — diuji langsung.
- `current_page` tidak memotong daftar: 1, 5, dan 15 menghasilkan daftar yang
  sama. Tetap dikirim karena itu yang dipakai situsnya.
- Header `HX-Request` tidak diperlukan.
- **Host CDN berbeda antar judul** (`scans-hot.planeptune.us`,
  `scans.lastation.us`, …), jadi host tidak di-hardcode. Yang stabil:
  path `/manga/<Judul>/`, nama file `<chapter>-<halaman>.<ext>`, dan
  `alt="Page N"`. Adapter memakai `alt` lebih dulu, nama file sebagai cadangan.
- CDN gambar **tidak mengirim header CORS** dan **tidak mewajibkan Referer**.
  Karena tanpa CORS, fetch dari content script ditolak browser; gambarnya
  diambil lewat jalur background (service worker + DNR). Popup sudah mencoba
  jalur halaman lebih dulu lalu jatuh ke background, jadi tidak ada konfigurasi
  tambahan di adapter.
- Chapter yang sudah dihapus dijawab dengan 307 ke `/404`; `fetch` mengikuti
  redirect itu sehingga status akhirnya tetap 200. Adapter memeriksa URL akhir
  supaya pesannya jelas, bukan "0 halaman".

**Mangapill** — `content/adapters/mangapill.js`
- Halaman chapter server-rendered: seluruh URL halaman sudah ada di HTML awal,
  jadi `autoScroll: false` dan tidak perlu API tambahan.
- `img.js-page` adalah **satu-satunya `<img>`** di halaman chapter (diuji: 15
  `<img>`, semuanya `js-page`). Filter direktori tetap dipakai sebagai jaring
  pengaman kalau kelas situs berubah.
- URL asli ada di `data-src`; `src` sengaja kosong sampai lazy-loader situs
  mengisinya. Karena itu adapter membaca `data-src` lebih dulu — daftar halaman
  bisa diambil tanpa gambar benar-benar termuat.
- Nomor halaman tersedia di dua tempat yang konsisten: awalan nama file
  (`1.png`, `14.jpeg`) dan akhir `alt` ("… Page 14"). Adapter memakai `alt`,
  lalu nama file sebagai cadangan. Ekstensi bisa `png` **atau** `jpeg`.
- CDN `cdn.readdetectiveconan.com` **mewajibkan Referer dari mangapill.com**
  (tanpa Referer → 403, dengan `https://example.com/` → 403, dengan
  `https://mangapill.com/` → 200). Fetch dari konteks halaman sudah membawa
  Referer yang benar; kalau gagal, jalur background menyuntik Referer via DNR.
  CDN ini juga tidak mengirim header CORS.
- Sebagian halaman memang nyaris kosong: file tetap JPEG valid dengan dimensi
  benar (784×1145) walau ukurannya di bawah 2 KB. Jangan membuang gambar
  berdasarkan ukuran file.

**Mgeko** — `content/adapters/mgeko.js`
- Server-rendered: seluruh URL halaman sudah ada di HTML awal, jadi
  `autoScroll: false`. `IntersectionObserver` yang ada di halaman hanya dipakai
  untuk memuat komentar, bukan gambar.
- Dua hal yang harus ditangani bersamaan:
  - **Nomor di nama file mulai dari 0** (`0.jpg` = halaman pertama), sedangkan
    nomor di `alt` mulai dari 1 ("… page 1"). Dua sumber ini beda basis;
    mengurutkan dengan nomor file akan menggeser seluruh urutan. Adapter
    memakai nomor dari `alt`, dan kalau `alt` tidak ada memakai nomor file + 1.
  - **Elemen `mgr-page` terakhir adalah gambar kredit situs**
    (`/credits-mgeko.png`, `alt="Mgeko credits"`) yang muncul di setiap
    chapter. Tanpa penyaringan, gambar ini masuk PDF sebagai halaman terakhir.
- Filter utama: hanya terima URL ber-path
  `/comic/<slug>/chapter-<n>/<angka>.<ext>`. Ini sekaligus membuang logo,
  placeholder `loading_api.svg`, dan gambar kredit.
- Host CDN tidak di-hardcode (`imgsrv5.com`; situs sejenis kadang memakai
  server lain). Yang stabil adalah path `/sv2/comic/<slug>/chapter-<n>/`.
- CDN tidak mewajibkan Referer (diuji: 200 tanpa Referer) dan tidak mengirim
  header CORS, jadi gambar diambil lewat jalur background.

**Manga Read** — `content/adapters/mangaread.js`
- WordPress + theme Madara, server-rendered: seluruh URL halaman sudah ada di
  HTML awal, jadi `autoScroll: false`.
- Wadah `.reading-content` memisahkan gambar chapter dari logo, ikon, dan pixel
  tracker (`mc.yandex.ru`) yang ada di luar wadah.
- Nomor halaman ada di atribut `id` (`image-0`, `image-1`, …) dan selalu
  berurutan 0..n-1. **Nomor di nama file tidak bisa dipakai**: penomorannya
  bergeser per chapter (chapter 210 mulai dari `2.jpeg`, chapter lain mulai dari
  `3.jpeg`). Jadi `id` yang jadi acuan.
- Nilai `src` mengandung **TAB dan baris baru** di depan (artefak template
  situs), jadi wajib di-`trim()`. Tanpa trim, URL-nya tidak valid.
- **Referer menentukan isi gambar.** Diuji langsung: tanpa Referer atau dengan
  Referer halaman chapter → halaman komik asli (JPEG 720×10000, ~1,3 MB).
  Dengan Referer dari domain lain → server menyajikan **gambar iklan**
  (PNG 2172×724). Origin tidak berpengaruh, hanya Referer. Ini alasan penting
  untuk tidak pernah mengambil gambar dengan Referer yang dikosongkan; jalur
  halaman dan jalur background (DNR) sama-sama mengirim Referer yang benar.
- Gambar tidak mengirim header CORS.
- Kontennya webtoon (halaman sangat panjang, 720×10000) — penskalaan ditangani
  pembuat PDF, bukan adapter.

**Semua situs** — kalau struktur berubah total, `generic.js` biasanya tetap
menemukan gambar lewat scan DOM, hanya mungkin urutannya kurang tepat.

---

## Melaporkan masalah

Kalau ada yang tidak berjalan — scan gagal, gambar tidak muncul, urutan salah,
atau situs belum didukung — gunakan tombol **Laporkan masalah** di bagian bawah
popup. Tombol itu membuka halaman GitHub Issues dengan laporan **sudah terisi
otomatis**:

- judul singkat (mis. `[Bug] Scan gagal di Komiku`)
- template langkah mengulang yang tinggal kamu isi
- diagnostik: versi extension, versi Chrome, sistem operasi, situs, adapter
  yang terdeteksi, jumlah halaman hasil scan, dan pesan error terakhir

Yang **tidak** dikirim: URL halaman lengkap (hanya hostname, karena URL chapter
bisa memuat judul bacaan seseorang), cookie, isi halaman, atau data pribadi
lainnya. Tidak ada yang terkirim otomatis — kamu masih melihat dan bisa mengubah
laporan sebelum menekan **Submit new issue** di GitHub.

Melaporkan lewat jalur lain juga boleh: buka
[Issues](https://github.com/jauhariel/chapter2pdf/issues) langsung. Yang paling
membantu adalah nama situs dan pesan error yang muncul di popup.

---

## Kompatibilitas browser

**Saat ini hanya Chrome, Edge, dan Brave (Chromium) versi 116+.** Firefox dan
Safari **belum didukung** — dan ini bukan soal perbedaan cara memasang,
extension-nya memang tidak akan berfungsi di sana.

Penyebabnya, dua API inti yang dipakai tidak ada di Firefox:

| Yang dipakai | Status di Firefox |
|---|---|
| `chrome.offscreen` | **Tidak ada.** API ini hanya ada di Chromium. Tanpa ini, jsPDF dan canvas tidak punya tempat berjalan, sehingga PDF tidak bisa dibuat. |
| `background.service_worker` | **Tidak didukung.** Firefox memakai `background.scripts` (event page) untuk MV3. |

`declarativeNetRequest` (dipakai untuk menyuntik header Referer) sebenarnya
sudah didukung Firefox, jadi bukan itu penghalangnya.

**Kalau ingin menambah dukungan Firefox**, yang perlu dikerjakan:

1. Tambahkan `background.scripts` di manifest (boleh berdampingan dengan
   `service_worker` — Chrome memakai yang pertama yang dikenalnya, Firefox
   memakai `scripts`).
2. Pindahkan pembuatan PDF keluar dari `offscreen`. Pilihannya: membuat PDF
   langsung di service worker/event page, atau membuka tab tersembunyi sebagai
   pengganti offscreen. Ini perubahan arsitektur, bukan penyesuaian kecil.
3. Ganti `chrome.*` menjadi namespace `browser.*` (atau sediakan shim), karena
   Firefox memakai `browser.*` dengan promise.
4. Uji ulang semua adapter, karena perilaku `host_permissions` dan
   `declarativeNetRequest` sedikit berbeda.

Belum ada rencana mengerjakannya. Kalau kamu butuh, buka
[Issue](https://github.com/jauhariel/chapter2pdf/issues) supaya bisa dilacak.

---

## Batasan yang diketahui

- **Memori**: semua gambar disimpan sebagai dataURL di memori. Chapter sangat
  panjang (>100 halaman resolusi tinggi) bisa membuat popup lambat; pilih preset
  `Kompak` untuk mengurangi beban.
- **Kualitas PDF**: default sekarang **Asli** (resolusi penuh). Untuk chapter
  panjang, pilih `Seimbang`/`Kompak` agar file tidak terlalu besar.
- **WebP**: jsPDF 2.5 punya decoder WebP parsial, jadi WebP selalu di-encode
  ulang lewat canvas. Karena itu preset `Asli` untuk WebP berarti JPEG 95%,
  bukan byte asli.
- **Offscreen**: dokumen offscreen ditutup setelah PDF selesai dibuat. Kalau
  dibiarkan terbuka, Chrome menahan memorinya.
- **Infinite scroll**: Komiku memuat chapter berikutnya saat di-scroll. Adapter
  hanya mengambil chapter yang sedang dibuka, tidak ikut chapter selanjutnya.
- **DRM/login**: situs yang butuh login tetap bisa karena fetch dilakukan di
  konteks halaman (cookie ikut). Situs dengan proteksi yang menolak `fetch`
  dari halaman itu sendiri tidak akan bekerja.

## Izin (permissions)

| Izin | Alasan |
|---|---|
| `activeTab`, `scripting` | inject content script ke tab aktif saat user klik Scan |
| `downloads` | menyimpan file PDF |
| `offscreen` | menjalankan jsPDF + canvas di luar service worker |
| `declarativeNetRequest` | menyuntik header `Referer`/`Origin` saat fetch cadangan |
| `host_permissions: <all_urls>` | fetch gambar dari CDN mana pun |

---

## Untuk maintainer: membuat rilis

Zip rilis dibuat oleh script, jangan disusun manual — supaya struktur folder
dan pemisah path di dalam zip selalu benar.

Jalankan dari **root repo** (folder induk `chapter2pdf/`):

```bash
bash scripts/package.sh
```

Hasilnya: `dist/chapter2pdf-v<versi>.zip`, dengan isi:

```
chapter2pdf/
├── manifest.json      ← di level teratas, siap untuk "Load unpacked"
├── background/
├── content/
├── offscreen/
├── popup/
├── shared/
├── lib/
├── icons/
├── README.md
└── LICENSE
```

Versi diambil otomatis dari `manifest.json`. Sebelum rilis:

1. Naikkan `"version"` di `chapter2pdf/manifest.json`.
2. Jalankan `bash scripts/package.sh`.
3. Uji zip-nya: ekstrak ke folder kosong, lalu **Load unpacked** ke Chrome.
4. Buat tag dan rilis di GitHub, upload zip dari `dist/` sebagai aset:
   ```bash
   git tag v1.2.0
   git push origin v1.2.0
   gh release create v1.2.0 dist/chapter2pdf-v1.2.0.zip \
     --title "v1.2.0" --notes "Ringkasan perubahan."
   ```

Catatan teknis: script memakai `scripts/_zip_build.py` (Python `zipfile`)
karena `Compress-Archive` bawaan PowerShell menulis path dengan backslash —
tidak sesuai spesifikasi ZIP dan bisa membuat Chrome gagal membaca manifest.

---

## Lisensi & disclaimer

Kode extension ini dilisensikan di bawah **MIT License** — lihat [LICENSE](LICENSE).

Extension ini **hanya alat bantu** untuk membaca offline: ia mengunduh gambar
yang sudah tampil di browser kamu, lalu menggabungkannya jadi PDF. Tidak ada
konten komik yang dibundel di repo ini, dan tidak ada server milik proyek.

Semua komik, gambar, dan terjemahan adalah milik penerbit / grup scanlation
masing-masing. Gunakan hanya untuk keperluan pribadi, dan dukung karya aslinya
dengan membeli atau membaca di sumber resmi. Kamu bertanggung jawab mematuhi
ketentuan layanan masing-masing situs.

`lib/jspdf.umd.min.js` adalah [jsPDF](https://github.com/parallax/jsPDF) versi
2.5.2, dilisensikan MIT oleh pemiliknya.

Proyek ini tidak berafiliasi dengan Doujindesu, Komiku, Shinigami, atau situs
mana pun yang didukung.
