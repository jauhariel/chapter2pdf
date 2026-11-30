# Chapter2PDF — Comic to PDF

> 🇮🇩 [Versi Bahasa Indonesia](README.md)

A Chrome extension (Manifest V3) that grabs every image in a comic chapter from
various sites and combines them into a single PDF file.

The popup UI and Chrome extension page follow your browser language
automatically (Indonesian or English) via `_locales`.

## Supported sites

| Site | Adapter | Image source |
|---|---|---|
| Doujindesu | `doujindesu` | `ts_reader.run({...})` config |
| Komiku (komiku.org) | `komiku` | `img.ww[data-src]` + page number in `id` |
| Komikindo (komikindo.ch) | `komikindo` | `.chapter-image` + `/media/<id>/chapter-<n>/` path |
| Shinigami (shinigami.to / *.shinigami.mx) | `shinigami` | REST API `chapter/detail` |
| VoraToon (voratoon.co / 13.voratoon.com) | `voratoon` | `img` under `/wp-content/img/` + number from `alt` |
| Kiryuu (v7.kiryuu.to) | `kiryuu` | `[data-image-data]` container + number from filename |
| MangaDex (mangadex.org) | `mangadex` | REST API `at-home/server` |
| Weeb Central (weebcentral.com) | `weebcentral` | `chapter-images` endpoint |
| Mangapill (mangapill.com) | `mangapill` | `img.js-page[data-src]` + number from `alt` |
| Mgeko (mgeko.cc) | `mgeko` | `img.mgr-page` + `/comic/<slug>/chapter-<n>/` path |
| Manga Read (mangaread.org) | `mangaread` | `.reading-content` + `img[id="image-N"]` |
| Other sites | `generic` | automatic DOM scan fallback |

**Dedicated adapters** (the first eleven) give precise results: page order and
count are guaranteed to match the source.

**The generic adapter** handles every other site and tries four strategies in
order:

1. **numbered attributes** (`id`, `data-page`) — the most accurate ordering
2. **`alt="Page N"`** — for readers that number pages in the alt attribute
3. **DOM scan** — all `<img>` + `background-image`, filtering ads/logos by
   size, aspect ratio, filename, and storage directory
4. **the site's internal API** — for SPAs that put no `<img>` in the HTML at
   all. Only attempted on `/komik/read/<slug>/<chapter>` URLs, and only when
   the three strategies above yield fewer than 2 images.

It won't be perfect on sites with unusual structures (e.g. images drawn into
`<canvas>`), but it works on the majority of comic sites.

### Two common traps already handled

**Images behind an image proxy.** Some sites wrap images in their own proxy, so
every URL differs only in the query string:

```
https://cdn.example.test/proxy/image?url=https%3A%2F%2Fimg.origin.test%2F...1_part1.webp
https://cdn.example.test/proxy/image?url=https%3A%2F%2Fimg.origin.test%2F...1_part2.webp
```

The filename is identical for all of them. Without accounting for the query
string, every page is treated as a duplicate and the result collapses to
**1 page**. Dedupe now includes the query when the filename is generic, while
still ignoring the query for specific filenames so host mirrors are still
detected as duplicates.

**SPAs with no `<img>` in the HTML.** Some sites render images entirely through
JavaScript, leaving the initial HTML with 0 `<img>`. The API detection in
strategy 4 covers this case.

### Domain mirrors and fallback URLs

Some sites (Komikindo) serve images from several rotating domains. The page
includes a `data-fallbacks` attribute with alternative URLs. The adapter passes
these along as `fallbacksByUrl`, and the popup automatically retries a fallback
URL if the primary host fails to download — so one dead domain doesn't drop a
page from your PDF.

---

## Installation

This extension is **not distributed via the Chrome Web Store**, so it's
installed manually (*load unpacked*). Requires **Chrome / Edge / Brave 116+**.

### From a release (easiest)

1. Open the
   **[latest Releases](https://github.com/jauhariel/chapter2pdf/releases/latest)**
   page.
2. Download `chapter2pdf-vX.Y.Z.zip` from the newest release.
3. **Extract** the zip to a permanent folder, e.g.:
   ```
   C:\Users\<name>\Extensions\chapter2pdf\
   ```
   > Don't run it straight from inside the zip — Chrome needs a real folder,
   > and that folder must **not be moved or deleted** while the extension is in use.

   After extracting, the folder must directly contain `manifest.json`
   (not `chapter2pdf/chapter2pdf/manifest.json`).
4. Open `chrome://extensions` in the address bar.
5. Enable **Developer mode** (toggle in the top right).
6. Click **Load unpacked**, then select the extracted folder.
7. The Chapter2PDF icon appears in the toolbar. If you don't see it, click the
   puzzle piece 🧩 and pin the extension.

### From source (for development)

```bash
git clone https://github.com/jauhariel/chapter2pdf.git
```

Then in `chrome://extensions` → **Load unpacked** → select the `chapter2pdf`
folder (the one containing `manifest.json`).

### Updating to a new version

The extension **can tell you itself** when a new version is available.

**How to know there's a new version.** Open the popup — the top right shows the
version currently installed (e.g. `v1.2.0`):

- New version exists → a green banner appears saying **"Version X.Y.Z
  available"** with a **Download** button that opens the latest Releases page.
- Already up to date → no banner. Hover the version number to see the status.
- Check failed (offline / blocked) → no banner, and the tooltip says the check
  failed. Core functionality keeps working as normal.

Click the version number to **force a re-check** (bypassing the cache).
Automatic checks are limited to once every 6 hours to avoid GitHub rate limits;
results are cached in `chrome.storage.local`.

> The update check only calls `GET api.github.com/repos/.../releases/latest`,
> sending no data about you. If you'd rather avoid it, remove the
> `import { checkForUpdate }` line and the `refreshUpdateStatus()` call in
> `popup/popup.js`, then delete `shared/update-check.js`. The extension works
> fully without that module.

**Update steps.** The extension can't update itself (installed manually, not via
the Web Store), so one step stays manual. Two options:

**Automated (Windows, recommended).** Run the updater script from the repo root:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\update.ps1
```

It checks the latest release, downloads, validates, then overwrites your
extension folder. Other options:

```powershell
# check only, change nothing
powershell -ExecutionPolicy Bypass -File scripts\update.ps1 -CheckOnly

# extension folder somewhere else
powershell -ExecutionPolicy Bypass -File scripts\update.ps1 -Target "C:\Users\Me\Extensions\chapter2pdf"

# force install even if the version matches or is older
powershell -ExecutionPolicy Bypass -File scripts\update.ps1 -Force
```

When the script finishes, open `chrome://extensions` and click **reload** (⟳) on
the Chapter2PDF card. That part can't be automated — Chrome only reloads an
extension when the reload button is clicked or the browser restarts.

What the script safeguards:
- Validates the zip contents **before** touching your old folder (the manifest
  must be valid and genuinely belong to Chapter2PDF).
- Backs up the old folder; if installation fails, it's restored automatically.
- Refuses to downgrade unless `-Force` is given.
- **Your personal files are never deleted.** Only files that are part of the
  extension get cleaned up; anything else in that folder is reported and left
  untouched.

**Manual.** Download the newest zip → overwrite the contents of your existing
extracted folder → click **reload** on the extension card.

**From source.** `git pull` → click **reload** on the extension card.

After changing any code, **a reload is mandatory** — including after adding a
new adapter. If the popup still shows old behavior, close and reopen it.

**Checking the installed version.** The version number in the popup comes
straight from `manifest.json`. You can also see it on the extension card in
`chrome://extensions`.

### If installation fails

| Symptom | Cause & fix |
|---|---|
| "Manifest file is missing or unreadable" | Wrong folder selected. Pick the folder that **directly** contains `manifest.json`. |
| "Could not load javascript ... for script" | A file is missing from the extract, or the folder structure was changed. Extract the zip again. |
| Extension disappears after closing Chrome | The extension folder was moved/deleted. Reinstall from a permanent folder. |
| "This extension may have been corrupted" | Chrome is too old. Update Chrome to 116+. |
| Popup is blank / unresponsive | Reload the extension, then close and reopen the popup. |

Chrome will show a warning that "this extension can read data on all sites" —
that's expected, because it needs access to comic pages and their image CDNs.
See [Permissions](#permissions) for details.

---

## Usage

1. Open a **chapter** page — not a series listing.
2. Click the Chapter2PDF icon.
3. The top badge shows the detected adapter (e.g. `Komiku`).
4. **Scan page** → **Save as PDF**.
5. The PDF is saved to your Downloads folder, named after the page title.

Popup options:

- **Auto lazy-load** — needed for sites that load images on scroll (Komiku,
  Doujindesu, VoraToon). Turn it off if all images are already loaded.
- **Order by position** — reorders based on vertical position in the DOM.
  Useful when scan order looks scrambled.
- **PDF quality**
  - `Original` — full resolution. JPEG/PNG are embedded without re-encoding;
    WebP is re-encoded to JPEG 95% (jsPDF lacks a reliable WebP decoder).
  - `High` / `Balanced` / `Compact` — caps dimensions (1600/1200/900 px) and
    JPEG quality (90/80/70%).

---

## Reporting problems

If something doesn't work — scan fails, images are missing, order is wrong, or a
site isn't supported — use the **Report a problem** button at the bottom of the
popup. It opens GitHub Issues with the report **already filled in**:

- a short title (e.g. `[Bug] Scan failed on Komiku`)
- a reproduction-steps template for you to fill in
- diagnostics: extension version, Chrome version, OS, site, detected adapter,
  scanned page count, and the last error message

What is **not** sent: the full page URL (only the hostname, because a chapter
URL can reveal what someone is reading), cookies, page content, or any other
personal data. Nothing is sent automatically — you review and can edit the
report before pressing **Submit new issue** on GitHub.

You can also report directly via
[Issues](https://github.com/jauhariel/chapter2pdf/issues). The most helpful
information is the site name and the error message shown in the popup.

---

## File structure

```
chapter2pdf/
├── manifest.json               extension configuration
├── README.md                   Indonesian docs
├── README.en.md                this file
│
├── _locales/                   UI translations
│   ├── id/messages.json
│   └── en/messages.json
│
├── background/                 service worker (no DOM)
│   ├── service-worker.js       message routing + PDF orchestration
│   ├── referer-fetch.js        image fetch + Referer header via DNR
│   └── offscreen-host.js       open/close the offscreen document
│
├── content/                    runs in the web page (classic script)
│   ├── registry.js             core: adapter list + shared helpers
│   ├── main.js                 message listener (PING/SCAN/FETCH)
│   └── adapters/
│       ├── doujindesu.js
│       ├── komiku.js
│       ├── komikindo.js       /media/ path + data-fallbacks
│       ├── shinigami.js       API-based (SPA, no image DOM)
│       ├── voratoon.js        /wp-content/img/ + number from alt
│       ├── kiryuu.js          [data-image-data] container + filename number
│       ├── mangadex.js        API-based (at-home/server)
│       ├── weebcentral.js     endpoint-based (chapter-images)
│       ├── mangapill.js       img.js-page[data-src] + number from alt
│       ├── mgeko.js           img.mgr-page + /comic/<slug>/chapter-<n>/ path
│       ├── mangaread.js       .reading-content + img[id="image-N"]
│       └── generic.js          fallback, registered last
│
├── offscreen/                  where jsPDF & canvas run
│   ├── offscreen.html
│   ├── offscreen.js            message bridge
│   └── pdf-builder.js          image → PDF logic
│
├── popup/                      UI
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
│
├── shared/                     used by popup + background (ES modules)
│   ├── sites.js                content script file list (order matters)
│   ├── util.js                 sanitizeFilename, sleep, blobToDataUrl
│   ├── i18n.js                 chrome.i18n wrapper + applyI18n
│   ├── update-check.js         latest version check via GitHub Releases
│   └── report.js               issue draft builder
│
├── lib/
│   └── jspdf.umd.min.js
└── icons/
```

### Why `content/` doesn't use `import`

Files in `content/` are injected via `chrome.scripting.executeScript`, which runs
them as **classic scripts**, not ES modules. Therefore:

- Don't use `import`/`export` in `content/**`.
- Files communicate through the global `window.__Chapter2Pdf`.
- The order in `shared/sites.js` **matters**: registry first, then adapters,
  then main.

`background/`, `popup/`, and `shared/` may use ES modules (already configured in
`manifest.json` and the `<script type="module">` tags).

### Data flow

```
popup.js
  │ executeScript(content/*)         ← inject adapters
  │ sendMessage SCAN_IMAGES
  ▼
content/main.js → adapter.collect()  → list of image URLs
  ▲
  │ popup requests FETCH_IMAGE_PAGE per URL (fetch in page context:
  │ real cookies & referer included, so hotlink protection passes)
  │ on failure → background FETCH_IMAGE (Referer header injected via DNR)
  ▼
background/service-worker.js → offscreen → pdf-builder.js → jsPDF
  ▼
chrome.downloads.download()
```

### Translations

All UI text lives in `_locales/<lang>/messages.json`. `default_locale` is `id`,
so Indonesian is the fallback when no match is found.

**The popup UI language can be chosen manually.** A small globe dropdown in the
bottom-right of the popup offers:

- **Follow browser** (default) — uses the browser UI language
- **Bahasa Indonesia** — force Indonesian
- **English** — force English

The choice is saved in `chrome.storage.local` and persists across popup
openings. This exists because `chrome.i18n.getMessage()` always follows the
browser locale and cannot be forced, so users whose browser is in English would
otherwise never see the Indonesian UI.

How it works internally:

- With **Follow browser**, text comes from `chrome.i18n` (the native mechanism).
- When the chosen language differs from the browser's, `shared/i18n.js` fetches
  `_locales/<lang>/messages.json` directly and fills placeholders itself.

Other implementation notes:

- HTML uses `data-i18n="key"` (and `data-i18n-title` / `data-i18n-aria`);
  `applyI18n()` fills them in at popup load.
- JS uses `t("key", ["value"])` from `shared/i18n.js`.
- `manifest.json` uses `__MSG_key__` placeholders. **The extension name and
  description on `chrome://extensions` always follow the browser locale** —
  they cannot be overridden at runtime.
- To add a language, copy `_locales/en/` to `_locales/<code>/`, translate the
  `message` fields, and add the code to `LANGS` in `shared/i18n.js` so it
  appears in the dropdown. Keep the keys and placeholders identical.

---

## Adding a new site

This is the main part: **one file per site**.

### 1. Create `content/adapters/newsite.js`

```js
(() => {
  const G = window.__Chapter2Pdf;
  if (!G) return;
  const { helpers: h } = G;

  G.register({
    id: "newsite",
    label: "New Site",
    autoScroll: true,

    // true if this adapter handles the page
    match(url) {
      return /(^|\.)newsite\.com$/i.test(url.hostname);
    },

    // return { urls, method, expected? }
    async collect() {
      const urls = h.clean(h.collectNumbered("img.page"));
      return { urls, method: "img.page" };
    },
  });
})();
```

### 2. Register it in `shared/sites.js`

```js
export const CONTENT_FILES = [
  "content/registry.js",
  "content/adapters/doujindesu.js",
  "content/adapters/komiku.js",
  "content/adapters/komikindo.js",
  "content/adapters/shinigami.js",
  "content/adapters/voratoon.js",
  "content/adapters/kiryuu.js",
  "content/adapters/newsite.js",     // ← add it here
  "content/adapters/generic.js",     // generic must stay last among adapters
  "content/main.js",                 // main must be very last
];
```

### 3. Reload the extension

`chrome://extensions` → reload button on the extension card.

### Available helpers

All live in `content/registry.js` as `helpers` (`h`):

| Helper | Purpose |
|---|---|
| `h.jsonAfter("ts_reader.run(")` | extract a JSON object from inline `<script>`, handles strings & nested braces |
| `h.preferredSrcOf(img)` | the single most representative URL (`data-src` > `src` > `srcset`) |
| `h.allSrcOf(img)` | all candidate URLs from one `<img>` |
| `h.srcOf(img)` | first valid URL |
| `h.collectNumbered(sel)` | collect URLs ordered by `id`/`data-page`, **one URL per number** |
| `h.scanDomImages()` | free scan: `<img>` + CSS `background-image` |
| `h.clean(urls)` | remove duplicates & non-http |
| `h.dropOutlierDirectories(urls)` | drop images outside the majority directory |
| `h.isJunk(img)` | detect logos/icons/banners/ads |
| `h.looksLikePage(img)` | filter by size & aspect ratio |
| `h.scrollToBottom()` | auto-scroll for lazy-load |
| `h.waitImages(ms)` | wait for `<img>` to finish loading |
| `h.sortByDomPosition(urls)` | order by vertical page position |

### API-based vs DOM-based adapters

Adapters may choose how they work:

```js
G.register({
  id: "example",
  // API-based adapter: images come from an endpoint, not the DOM.
  autoScroll: false,            // → skip scrolling & image waiting
  match(url) { ... },
  async collect() {
    const res = await fetch("https://api.example.com/chapter/1");
    return { urls: [...], method: "API", expected: 10 };
  },
});
```

- `autoScroll: false` → the registry won't scroll or wait for `<img>`; faster
  and unaffected by lazy-load.
- `isChapterPage(url)` (optional) → if it returns `false`, the popup shows
  "not a chapter page" and the scan fails with a clear message.
- If `collect()` throws or returns 0 URLs, the next adapter is tried
  automatically (generic last). So a failing API adapter never blocks the DOM
  fallback.

### Debugging tips

1. Open the chapter page → DevTools → Console.
2. Inspect the site's raw config:
   ```js
   // find image URLs in the HTML
   [...document.images].map(i => [i.alt, i.id, i.className, i.currentSrc || i.src])
   ```
3. In the Console, after scanning once from the popup the content script is installed:
   ```js
   __Chapter2Pdf.list()        // registered adapters
   __Chapter2Pdf.find()        // the adapter in use
   await __Chapter2Pdf.find().collect()   // raw result
   ```
4. If `item`/`method` look right but pages are missing, it's usually lazy-load:
   make sure `autoScroll: true`.

---

## When a site changes

Adapters are deliberately layered (official config → numbered attributes → DOM
scan), so small changes don't break everything at once. What to check when
scanning starts failing:

**Komiku** — `content/adapters/komiku.js`
- Image selector: `PAGE_SELECTOR = "img.ww"` (the `ww` class is chapter-only)
- Reader container: `CONTAINER_SELECTOR = "#Baca_Komiku"`
- Page number: the `id` attribute
- Official page count: `.chapterInfo[valueGambar]`

**Doujindesu** — `content/adapters/doujindesu.js`
- Host names in the `HOSTS` array (this site moves domains often)
- Reader config: `ts_reader.run({...})`

**Komikindo** — `content/adapters/komikindo.js`
- Reader container: `#Baca_Komiku, .chapter-image`
- Primary filter: images are only accepted if the URL matches
  `/media/<number>/chapter-<n>/`. This is what removes banners and site assets —
  more reliable than filename matching (Komikindo's logo is named after the site
  itself, so it can't be identified by filename).
- Ordering: if **all** filenames end in `_001`, `_002`, … they're sorted by that
  number. Otherwise (some chapters use random hashes) they're sorted by vertical
  position. Both are tested.
- `data-fallbacks` holds a JSON array of mirror URLs; passed along as
  `fallbacksByUrl` and used by the popup when the primary host fails.
- Domains: `komikindo.ch` (primary) plus `komikindo.id/.info/.tv` in `HOSTS`.

**Shinigami** — `content/adapters/shinigami.js`
- This site is a **React SPA**: its HTML is just an empty `<div id="root">`, so
  DOM scanning is useless. The adapter calls the REST API:
  ```
  GET https://api.shinigami.io/v1/chapter/detail/{chapterId}
  ```
- The chapter ID comes from the page path: `/chapter/<uuid>`.
- Image URL = `data.base_url + data.chapter.path + data.chapter.data[i]`
- `data.chapter.data[]` is already in page order; `data.chapter.dims[]` holds
  `[width, height]` per page.
- The API sends `access-control-allow-origin: *`, so it can be fetched directly
  from the content script. The `cdn.shinigami.gg` CDN does not require a Referer.
- **Domains**: `shinigami.to` and `shinigami.gg` are landing pages only; the
  reader lives at `s1.shinigami.mx` (the shard number can change). The adapter
  matches all `shinigami.to|gg|mx|io` so it survives domain moves.
- The first page is usually the **scanlation group's credits page** (800×600) —
  that's part of the official chapter, so it's included.

**VoraToon** — `content/adapters/voratoon.js`
- Next.js, server-rendered: chapter images are already in the HTML, no separate
  API.
- Primary filter: image path `/wp-content/img/<letter>/<title>/<chapter>-<hash>/`.
  Series covers (`cvr.voratoon.id`), badges, and icons don't use this path.
- Page number is available in **two places**, consistently:
  - the `alt` attribute: `"Chapter 119 page 7"`
  - the filename prefix: `007-<hash>.jpg`
  The adapter uses `alt` first, then the filename as a fallback.
- **`cdn.voratoon.com` requires a Referer** (403 without it). Fetching from the
  page context already does this right; if that fails, the background path
  injects the Referer via DNR. No special configuration in the adapter.
- **Three domains, different roles:**
  - `voratoon.co` / `13.voratoon.com` → the reader (this is where chapters are read)
  - `voratoon.id` → a **gateway page** with domain choices and VPN/DNS guidance;
    it has no chapter images. The adapter returns `isChapterPage: false` for it,
    so the popup tells the user to open a chapter first.
- `isChapterPage` only accepts `/series/<title>/chapter/<n>`.

**Kiryuu** — `content/adapters/kiryuu.js`
- The key differentiator: every page image sits inside a **single container**,
  `[data-image-data]`. Ads, logos, and promo GIFs live outside it, making this
  the most reliable filter.
- Page numbers are in the filenames (`1.jpg`, `2.jpg`, …). If every file is
  numbered they're sorted by number; otherwise DOM order is kept.
- Images don't use lazy-load attributes — they're all in the HTML, so
  `autoScroll: false` keeps scanning fast.
- The `cdn.kiryuu.io` CDN does not require a Referer.
- **Two domains with different roles:**
  - `v7.kiryuu.to` → the reader (the "v7" version number can change; a host
    pattern is used rather than a fixed list)
  - `kiryuu.io` → a **gateway page** with domain/app choices and no chapter
    images. `isChapterPage` returns `false` here.
- Chapter URL: `/manga/<title>/chapter-<number>.<id>/`.

**MangaDex** — `content/adapters/mangadex.js`
- This site is an SPA, so the chapter page HTML contains no image URLs at all.
  The adapter uses the official public API — **no scrolling or auto-next
  needed**, because the full page list arrives in one response:
  ```
  GET https://api.mangadex.org/chapter/{chapterId}          → metadata
  GET https://api.mangadex.org/at-home/server/{chapterId}   → page list
  ```
- `at-home` response shape:
  ```
  { baseUrl: "https://<node>.mangadex.network",
    chapter: { hash: "2591970d…",
               data:      ["1-<hash>.png", …],   // full quality, ordered
               dataSaver: ["1-<hash>.jpg", …] }} // data-saver, same order
  ```
- Image URL = `baseUrl + /data/ + hash + / + data[i]`
  (data-saver: `/data-saver/` + `dataSaver[i]`).
- `data` and `dataSaver` are index-aligned, so data-saver is passed on as
  per-page `fallbacksByUrl` — if the full-quality node fails, the popup fetches
  the same page at lower quality instead of dropping it.
- The `chapter/{id}` call runs first to detect **external chapters**
  (`externalUrl` set, e.g. One Piece on MANGA Plus or Solo Leveling on
  Webnovel). Those have no images on MangaDex, and the adapter says so clearly
  instead of reporting "0 pages".
- The chapter ID is taken **only** from the `/chapter/<uuid>` segment. Title
  pages (`/title/<uuid>`) deliberately don't match, so the popup shows
  "not a chapter page" rather than an API 404.
- `baseUrl` is guaranteed valid for 15 minutes — enough for one scan + download.
- The image CDN does not require a Referer, and `access-control-allow-origin`
  echoes the caller's Origin, so fetching from the content script works. The
  background DNR path remains as a fallback.
- at-home allows 40 requests/minute; the adapter uses 2 per scan.

**Weeb Central** — `content/adapters/weebcentral.js`
- The chapter page is empty when the initial HTML arrives:
  `<section id="chapter-images">` is filled in later by Alpine.js. DOM scanning
  is therefore useless here. The adapter calls the same endpoint the site
  itself uses — **no scrolling or auto-next**, the whole page list arrives in
  one response:
  ```
  GET https://weebcentral.com/chapters/{chapterId}/images
      ?is_prev=False&current_page=1&reading_style=long_strip
  ```
- The response is an **HTML fragment**, not JSON, so it is parsed with
  `DOMParser`.
- `reading_style` **must be `long_strip`**. The `page` value (single-page
  reading mode) returns 0 images — verified directly.
- `current_page` does not truncate the list: 1, 5 and 15 all return the same
  pages. It is still sent because that is what the site uses.
- The `HX-Request` header is not needed.
- **The CDN host varies per title** (`scans-hot.planeptune.us`,
  `scans.lastation.us`, …), so it is never hardcoded. What is stable:
  the `/manga/<Title>/` path, the `<chapter>-<page>.<ext>` filename, and
  `alt="Page N"`. The adapter uses `alt` first and the filename as a fallback.
- The image CDN sends **no CORS headers** and **does not require a Referer**.
  Being CORS-less, a content-script fetch is rejected by the browser, so the
  images are fetched through the background path (service worker + DNR). The
  popup already tries the page path first and falls back to the background, so
  no extra adapter configuration is needed.
- Deleted chapters answer with a 307 to `/404`; `fetch` follows it, leaving the
  final status at 200. The adapter checks the final URL so the message is
  clear instead of "0 pages".

**Mangapill** — `content/adapters/mangapill.js`
- The chapter page is server-rendered: every page URL is already in the initial
  HTML, so `autoScroll: false` and no extra API is needed.
- `img.js-page` is the **only `<img>`** on a chapter page (verified: 15 `<img>`
  tags, all `js-page`). The directory filter stays as a safety net in case the
  site's class changes.
- The real URL lives in `data-src`; `src` is intentionally empty until the
  site's lazy-loader fills it. The adapter therefore reads `data-src` first, so
  the page list can be collected without the images ever loading.
- Page numbers appear in two consistent places: the filename prefix
  (`1.png`, `14.jpeg`) and the end of `alt` ("… Page 14"). The adapter uses
  `alt` first, the filename as a fallback. Extensions can be `png` **or**
  `jpeg`.
- The `cdn.readdetectiveconan.com` CDN **requires a Referer from mangapill.com**
  (no Referer → 403, `https://example.com/` → 403, `https://mangapill.com/` →
  200). Fetching from the page context already sends the right Referer; if that
  fails, the background path injects it via DNR. This CDN also sends no CORS
  headers.
- Some pages are genuinely almost blank: the file is still a valid JPEG with
  correct dimensions (784×1145) even when it is under 2 KB. Do not discard
  images based on file size.

**Mgeko** — `content/adapters/mgeko.js`
- Server-rendered: every page URL is already in the initial HTML, so
  `autoScroll: false`. The `IntersectionObserver` on the page only loads
  comments, not images.
- Two things must be handled together:
  - **Filename numbering starts at 0** (`0.jpg` is the first page), while the
    `alt` numbering starts at 1 ("… page 1"). The two sources use different
    bases, so sorting by filename shifts the whole order. The adapter uses the
    `alt` number, falling back to filename number + 1.
  - **The last `mgr-page` element is the site's credit image**
    (`/credits-mgeko.png`, `alt="Mgeko credits"`), present in every chapter.
    Without filtering it would end up as the last page of the PDF.
- Main filter: accept only URLs whose path is
  `/comic/<slug>/chapter-<n>/<number>.<ext>`. That also drops the logo, the
  `loading_api.svg` placeholder, and the credit image.
- The CDN host is not hardcoded (`imgsrv5.com`; related sites sometimes use
  another server). What is stable is the `/sv2/comic/<slug>/chapter-<n>/` path.
- The CDN does not require a Referer (verified: 200 without one) and sends no
  CORS headers, so images are fetched through the background path.

**Manga Read** — `content/adapters/mangaread.js`
- WordPress + Madara theme, server-rendered: every page URL is already in the
  initial HTML, so `autoScroll: false`.
- The `.reading-content` container separates chapter images from the logo,
  icons, and the `mc.yandex.ru` pixel tracker outside it.
- Page numbers live in the `id` attribute (`image-0`, `image-1`, …) and are
  always 0..n-1. **Filename numbering cannot be used**: it is offset per
  chapter (chapter 210 starts at `2.jpeg`, others at `3.jpeg`). The `id` is the
  source of truth.
- `src` values contain **tabs and newlines** at the front (a template artifact),
  so `trim()` is mandatory — without it the URL is invalid.
- **The Referer decides what the image actually is.** Verified directly: with
  no Referer or with the chapter page as Referer → the real comic page (JPEG
  720×10000, ~1.3 MB). With a Referer from another domain → the server serves
  an **advertisement image** (PNG 2172×724). Origin has no effect, only Referer
  does. That is why images must never be fetched with a blanked Referer; both
  the page path and the background DNR path send the correct one.
- Images carry no CORS headers.
- The content is webtoon-style (very tall pages, 720×10000) — scaling is handled
  by the PDF builder, not the adapter.

**All sites** — if the structure changes completely, `generic.js` will usually
still find images via DOM scan, though the order may be less accurate.

---

## Browser compatibility

**Currently Chrome, Edge, and Brave (Chromium) 116+ only.** Firefox and Safari
are **not supported** — and this isn't just a matter of installing it
differently; the extension genuinely won't work there.

Two core APIs it relies on don't exist in Firefox:

| Used here | Status in Firefox |
|---|---|
| `chrome.offscreen` | **Doesn't exist.** This API is Chromium-only. Without it, jsPDF and canvas have nowhere to run, so no PDF can be produced. |
| `background.service_worker` | **Not supported.** Firefox uses `background.scripts` (event page) for MV3. |

`declarativeNetRequest` (used to inject the Referer header) *is* supported in
Firefox, so that's not the blocker.

**If you want to add Firefox support**, here's what it takes:

1. Add `background.scripts` to the manifest (it can coexist with
   `service_worker` — Chrome picks the one it knows, Firefox uses `scripts`).
2. Move PDF generation out of `offscreen`. Options: build the PDF directly in
   the service worker/event page, or open a hidden tab as an offscreen
   replacement. That's an architectural change, not a small tweak.
3. Switch `chrome.*` to the `browser.*` namespace (or provide a shim), since
   Firefox uses `browser.*` with promises.
4. Re-test all adapters, because `host_permissions` and `declarativeNetRequest`
   behave slightly differently.

There are no plans to do this yet. If you need it, open an
[Issue](https://github.com/jauhariel/chapter2pdf/issues) so it can be tracked.

---

## Known limitations

- **Memory**: all images are held as dataURLs in memory. Very long chapters
  (>100 high-resolution pages) can make the popup slow; pick the `Compact`
  preset to reduce load.
- **PDF quality**: the default is now **Original** (full resolution). For long
  chapters, choose `Balanced`/`Compact` to keep the file size down.
- **WebP**: jsPDF 2.5 has a partial WebP decoder, so WebP is always re-encoded
  through canvas. That means the `Original` preset for WebP is JPEG 95%, not the
  original bytes.
- **Offscreen**: the offscreen document is closed after the PDF is built. Leaving
  it open makes Chrome hold onto its memory.
- **Infinite scroll**: Komiku loads the next chapter as you scroll. The adapter
  only captures the chapter currently open, not the next one.
- **DRM/login**: sites that require login still work because the fetch happens
  in the page context (cookies included). Sites whose protection rejects a
  `fetch` from the page itself will not work.
- **Manual install**: not distributed via the Chrome Web Store, so there are no
  automatic updates — see [Updating to a new version](#updating-to-a-new-version).

## Permissions

| Permission | Reason |
|---|---|
| `activeTab`, `scripting` | inject the content script into the active tab when the user clicks Scan |
| `downloads` | save the PDF file |
| `offscreen` | run jsPDF + canvas outside the service worker |
| `storage` | cache the update-check result |
| `declarativeNetRequest` | inject `Referer`/`Origin` headers for fallback fetches |
| `host_permissions: <all_urls>` | fetch images from any CDN |

---

## For maintainers: building a release

The release zip is built by a script — don't assemble it by hand, so the folder
structure and path separators inside the zip are always correct.

Run from the **repo root** (the parent of `chapter2pdf/`):

```bash
bash scripts/package.sh
```

Output: `dist/chapter2pdf-v<version>.zip`, containing:

```
chapter2pdf/
├── manifest.json      ← at the top level, ready for "Load unpacked"
├── _locales/
├── background/
├── content/
├── offscreen/
├── popup/
├── shared/
├── lib/
├── icons/
├── README.md
├── README.en.md
└── LICENSE
```

The version is read from `manifest.json` automatically. Before a release:

1. Bump `"version"` in `chapter2pdf/manifest.json`.
2. Run `bash scripts/package.sh`.
3. Test the zip: extract to an empty folder, then **Load unpacked** into Chrome.
4. Create a tag and GitHub release, uploading the zip from `dist/` as an asset:
   ```bash
   git tag v1.2.0
   git push origin v1.2.0
   gh release create v1.2.0 dist/chapter2pdf-v1.2.0.zip \
     --title "v1.2.0" --notes "Summary of changes."
   ```

Technical note: the script uses `scripts/_zip_build.py` (Python's `zipfile`)
because PowerShell's built-in `Compress-Archive` writes paths with backslashes —
which doesn't follow the ZIP spec and can make Chrome fail to read the manifest.

---

## License & disclaimer

This extension's code is licensed under the **MIT License** — see [LICENSE](LICENSE).

The extension is **only a helper** for offline reading: it downloads images that
are already displayed in your browser and combines them into a PDF. No comic
content is bundled in this repo, and there is no server owned by this project.

All comics, images, and translations belong to their respective publishers and
scanlation groups. Use for personal purposes only, and support the original
works by buying them or reading them at their official sources. You are
responsible for complying with each site's terms of service.

`lib/jspdf.umd.min.js` is [jsPDF](https://github.com/parallax/jsPDF) version
2.5.2, licensed MIT by its owners.

This project is not affiliated with Doujindesu, Komiku, Komikindo, VoraToon,
Shinigami, or any other supported site.
