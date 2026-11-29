// Pembuat PDF: array dataURL gambar → satu file PDF.
//
// Catatan format:
//   jsPDF 2.5 hanya punya decoder WebP parsial (beberapa varian memicu
//   alert("todo:WebP...") yang bisa menggantung proses). Situs seperti Komiku
//   mengirim .webp, jadi WebP/AVIF selalu didecode ulang lewat <canvas>:
//     - preset "original" → JPEG kualitas 0.95, resolusi penuh
//     - preset lain       → JPEG sesuai dimensi & kualitas preset
//   JPEG/PNG/GIF asli tetap ditanam apa adanya saat preset "original"
//   (tanpa re-encode, jadi tidak ada penurunan kualitas sama sekali).

const PRESETS = {
  original: null,
  high: { maxDim: 1600, quality: 0.9 },
  balanced: { maxDim: 1200, quality: 0.8 },
  compact: { maxDim: 900, quality: 0.7 },
};

/** Format yang aman ditanam langsung ke jsPDF. */
function nativeFormat(dataUrl) {
  if (/^data:image\/jpe?g/i.test(dataUrl)) return "JPEG";
  if (/^data:image\/png/i.test(dataUrl)) return "PNG";
  if (/^data:image\/gif/i.test(dataUrl)) return "GIF";
  return null; // webp, avif, bmp, dll → harus didecode canvas
}

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gambar rusak / tidak bisa dimuat"));
    img.src = dataUrl;
  });
}

/** Decode gambar lalu encode ulang lewat canvas. */
function reencode(img, { maxDim, mime, quality }) {
  const w0 = img.naturalWidth;
  const h0 = img.naturalHeight;
  const scale = maxDim ? Math.min(1, maxDim / Math.max(w0, h0)) : 1;
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (mime === "image/jpeg") {
    ctx.fillStyle = "#ffffff"; // hindari latar hitam untuk gambar transparan
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);

  return {
    dataUrl: canvas.toDataURL(mime, quality),
    width: w,
    height: h,
    fmt: mime === "image/png" ? "PNG" : "JPEG",
  };
}

/**
 * Render gambar menjadi PDF.
 * @param {string[]} images dataURL gambar, urut sesuai halaman
 * @param {string} quality "original" | "high" | "balanced" | "compact"
 * @returns {{ dataUrl: string, sizeBytes: number }}
 */
export async function renderPdf(images, quality) {
  if (!Array.isArray(images) || !images.length) throw new Error("Tidak ada gambar");

  const preset = PRESETS[quality] || null;
  const pages = [];

  for (const dataUrl of images) {
    const img = await loadImage(dataUrl);
    const fmt = nativeFormat(dataUrl);

    if (!preset && fmt) {
      // "Asli" & format sudah didukung jsPDF → tanam byte asli (tanpa re-encode)
      pages.push({
        dataUrl,
        fmt,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    } else if (preset) {
      // preset kompresi: batasi dimensi + JPEG berkualitas preset
      pages.push(
        reencode(img, { maxDim: preset.maxDim, mime: "image/jpeg", quality: preset.quality })
      );
    } else {
      // "Asli" tapi formatnya (webp/avif) tidak aman ditanam langsung:
      // pertahankan resolusi penuh, encode JPEG kualitas sangat tinggi.
      // (PNG lossless akan membengkakkan file 3–5× lipat dari aslinya.)
      pages.push(reencode(img, { maxDim: null, mime: "image/jpeg", quality: 0.95 }));
    }
    img.src = ""; // lepas referensi agar memori cepat kembali
  }

  const first = pages[0];
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation: first.width > first.height ? "landscape" : "portrait",
    unit: "px",
    format: [first.width, first.height],
    compress: true,
  });

  pages.forEach((page, i) => {
    if (i > 0) {
      doc.addPage([page.width, page.height], page.width > page.height ? "landscape" : "portrait");
    }
    doc.addImage(page.dataUrl, page.fmt, 0, 0, page.width, page.height);
  });

  const dataUrl = doc.output("datauristring");
  const sizeBytes = Math.round((dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75);
  return { dataUrl, sizeBytes };
}
