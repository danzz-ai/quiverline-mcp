// Quiverline logo upload for the Pons launch page.
// Pons stores the logo as an on-chain string (max 512 bytes) and does not
// host images for integrators, so the launch page uploads here and we
// forward the image to a public image host, returning a short https URL
// that fits on chain. Images only, size-capped, rate-limited.
const rate = new Map();
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = {
  "image/png": { ext: "png", magic: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  "image/jpeg": { ext: "jpg", magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/webp": { ext: "webp", magic: (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" },
  "image/gif": { ext: "gif", magic: (b) => b.toString("ascii", 0, 4) === "GIF8" },
};

async function withTimeout(promise, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try { return await promise(ctrl.signal); } finally { clearTimeout(t); }
}

// Permanent anonymous host. Returns a short files.catbox.moe URL.
async function viaCatbox(buf, type, ext) {
  return withTimeout(async (signal) => {
    const fd = new FormData();
    fd.append("reqtype", "fileupload");
    fd.append("fileToUpload", new Blob([buf], { type }), "logo." + ext);
    const r = await fetch("https://catbox.moe/user/api.php", { method: "POST", body: fd, signal });
    const text = (await r.text()).trim();
    if (!r.ok || !/^https:\/\/files\.catbox\.moe\/\S+$/.test(text)) throw new Error("catbox " + r.status);
    return text;
  }, 15000);
}

// Permanent anonymous host. API returns a thumbnail URL; the direct image
// lives on the img host under /images/ instead of /thumbs/.
async function viaPixhost(buf, type, ext) {
  return withTimeout(async (signal) => {
    const fd = new FormData();
    fd.append("img", new Blob([buf], { type }), "logo." + ext);
    fd.append("content_type", "0");
    const r = await fetch("https://api.pixhost.to/images", { method: "POST", body: fd, signal });
    const j = await r.json().catch(() => null);
    const th = j && j.th_url;
    if (!r.ok || !th) throw new Error("pixhost " + r.status);
    return th.replace(/^(https:\/\/)t(\d+)\.pixhost\.to\/thumbs\//, "$1img$2.pixhost.to/images/");
  }, 15000);
}

// Long-retention host for small files (last resort).
async function via0x0(buf, type, ext) {
  return withTimeout(async (signal) => {
    const fd = new FormData();
    fd.append("file", new Blob([buf], { type }), "logo." + ext);
    const r = await fetch("https://0x0.st", { method: "POST", body: fd, signal });
    const text = (await r.text()).trim();
    if (!r.ok || !/^https:\/\/0x0\.st\/\S+$/.test(text)) throw new Error("0x0 " + r.status);
    return text;
  }, 15000);
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "POST only" });
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0] || "unknown";
  const now = Date.now();
  const hits = (rate.get(ip) || []).filter((t) => now - t < 60000);
  if (hits.length >= 10) return res.status(429).json({ ok: false, error: "Too many uploads, wait a minute." });
  hits.push(now); rate.set(ip, hits);

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const { type, data } = body || {};
  const spec = TYPES[type];
  if (!spec) return res.status(400).json({ ok: false, error: "Use a PNG, JPG, WEBP or GIF image." });
  if (typeof data !== "string" || data.length > Math.ceil(MAX_BYTES * 1.4))
    return res.status(400).json({ ok: false, error: "Image is too large (max 2 MB)." });
  let buf;
  try { buf = Buffer.from(data, "base64"); } catch { buf = null; }
  if (!buf || buf.length < 32 || buf.length > MAX_BYTES || !spec.magic(buf))
    return res.status(400).json({ ok: false, error: "That file is not a valid image." });

  const errors = [];
  for (const host of [viaCatbox, viaPixhost, via0x0]) {
    try {
      const url = await host(buf, type, spec.ext);
      if (url && url.length <= 512) return res.json({ ok: true, url });
      errors.push("url too long");
    } catch (e) { errors.push(e.message || String(e)); }
  }
  return res.status(502).json({
    ok: false,
    error: "Image hosting is unreachable right now (" + errors.join("; ") + "). Try again, or paste an image link.",
  });
}
