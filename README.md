# Chapter2PDF

**Simpan chapter komik jadi satu file PDF.** Extension Chrome yang mengambil
semua gambar pada halaman chapter yang sedang kamu buka, lalu menggabungkannya
menjadi satu PDF yang rapi dan siap dibaca offline.

Tidak perlu copy-paste URL gambar satu per satu, tidak perlu aplikasi tambahan.

---

## Yang bikin beda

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

---

## Download

Ambil file `chapter2pdf-vX.Y.Z.zip` dari halaman
**[Releases terbaru](https://github.com/jauhariel/chapter2pdf/releases/latest)**,
lalu ikuti [panduan instalasi](chapter2pdf/README.md#instalasi).

Ringkasnya:

1. Ekstrak zip ke folder permanen (jangan jalankan dari dalam zip).
2. Buka `chrome://extensions`
3. Aktifkan **Developer mode** (kanan atas)
4. Klik **Load unpacked**, pilih folder hasil ekstrak (yang berisi `manifest.json`)

Butuh Chrome / Edge / Brave versi 116 ke atas.

---

## Cara pakai

1. Buka halaman **chapter** — bukan halaman daftar komik.
2. Klik ikon Chapter2PDF di toolbar.
3. Popup menunjukkan situs yang terdeteksi, misal `Komiku`.
4. Klik **Scan halaman**, lalu **Simpan sebagai PDF**.
5. PDF tersimpan di folder Download.

---

## Struktur repo

```
.
├── chapter2pdf/            ← source extension (folder inilah yang di-load Chrome)
│   ├── manifest.json
│   ├── content/adapters/   ← satu file per situs
│   ├── background/         ← service worker
│   ├── offscreen/          ← pemrosesan gambar + jsPDF
│   ├── popup/              ← tampilan extension
│   └── shared/
├── scripts/
│   ├── package.sh          membuat zip rilis
│   └── _zip_build.py       helper zip (path separator yang benar)
├── dist/                   hasil build (tidak di-commit)
└── LICENSE
```

## Untuk maintainer

```bash
bash scripts/package.sh     # → dist/chapter2pdf-v<versi>.zip
```

Versi diambil dari `chapter2pdf/manifest.json`. Detail langkah rilis ada
di [README extension](chapter2pdf/README.md#untuk-maintainer-membuat-rilis).

---

## Lisensi

[MIT](LICENSE). Tidak ada konten komik yang dibundel di repo ini — semua hak
milik penerbit dan grup scanlation masing-masing. Gunakan untuk keperluan
pribadi, dan dukung karya aslinya di sumber resmi.
