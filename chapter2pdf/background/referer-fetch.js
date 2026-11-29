// Fetch gambar dari service worker dengan header Referer/Origin via
// declarativeNetRequest — dipakai sebagai fallback kalau fetch dari konteks
// halaman gagal (mis. halaman berpindah saat proses berjalan).

let ruleId = 1;

function originOf(url, fallback = "https://komiku.org/") {
  try {
    return new URL(url).origin;
  } catch {
    return fallback;
  }
}

/**
 * @param {string} url     URL gambar
 * @param {string} pageUrl URL halaman chapter (sumber Referer)
 * @returns {Promise<Blob>}
 */
export async function fetchWithReferer(url, pageUrl) {
  const id = ruleId++;
  const origin = originOf(pageUrl);

  await chrome.declarativeNetRequest.updateSessionRules({
    addRules: [
      {
        id,
        priority: 1,
        action: {
          type: "modifyHeaders",
          requestHeaders: [
            { header: "Referer", operation: "set", value: pageUrl || origin + "/" },
            { header: "Origin", operation: "set", value: origin },
          ],
        },
        condition: {
          urlFilter: url,
          resourceTypes: ["xmlhttprequest", "other"],
        },
      },
    ],
  });

  try {
    const resp = await fetch(url, {
      credentials: "include",
      headers: { Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8" },
    });
    if (!resp.ok) throw new Error("HTTP " + resp.status);

    const blob = await resp.blob();
    if (!blob.type.startsWith("image/") && blob.size < 1000) {
      throw new Error("Respons bukan gambar");
    }
    return blob;
  } finally {
    chrome.declarativeNetRequest
      .updateSessionRules({ removeRuleIds: [id] })
      .catch(() => {});
  }
}
