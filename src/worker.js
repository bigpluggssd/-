// GET /a/Название - страница-превью для мессенджеров (иконка, название, описание),
// человека сразу перекидывает на сайт с карточкой приложения.
const OVERLAY = "https://raw.githubusercontent.com/bigpluggssd/-/main/overlay.txt";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function findPreview(text, name) {
  let cur = null;
  const want = name.toLowerCase();
  for (const line of text.replace(/\r/g, "").split("\n")) {
    const t = line.trim();
    if (/^\[card\d+\]$/i.test(t)) { if (cur && cur.name.toLowerCase() === want) return cur; cur = { name: "", preview: "" }; continue; }
    if (!cur) continue;
    const eq = t.indexOf("=");
    if (eq > 0) {
      const k = t.slice(0, eq).trim().toLowerCase(), v = t.slice(eq + 1).trim();
      if (k === "name") cur.name = v; else if (k === "preview") cur.preview = v;
    }
  }
  return cur && cur.name.toLowerCase() === want ? cur : null;
}


// POST /api/icon?name=Название   (заголовок X-Token, тело - PNG)
// Магазин присылает сюда иконку приложения. APK на сервере не хранятся.
async function uploadIcon({ request, env }) {
  if (!env.UPLOAD_TOKEN || request.headers.get("X-Token") !== env.UPLOAD_TOKEN)
    return new Response("forbidden", { status: 403 });
  const name = (new URL(request.url).searchParams.get("name") || "").trim().toLowerCase();
  if (!name || name.length > 80) return new Response("bad name", { status: 400 });
  const buf = await request.arrayBuffer();
  if (buf.byteLength < 100 || buf.byteLength > 300000) return new Response("bad size", { status: 413 });
  const b = new Uint8Array(buf);
  if (!(b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)) return new Response("png only", { status: 415 });
  await env.ICONS.put("icon:" + name, buf);
  return new Response("ok");
}

// POST /api/card?name=Название (X-Token, тело - PNG 1200x630): картинка-превью для ссылки
async function uploadCard({ request, env }) {
  if (!env.UPLOAD_TOKEN || request.headers.get("X-Token") !== env.UPLOAD_TOKEN)
    return new Response("forbidden", { status: 403 });
  const name = (new URL(request.url).searchParams.get("name") || "").trim().toLowerCase();
  if (!name || name.length > 80) return new Response("bad name", { status: 400 });
  const buf = await request.arrayBuffer();
  if (buf.byteLength < 100 || buf.byteLength > 600000) return new Response("bad size", { status: 413 });
  const b = new Uint8Array(buf);
  if (!(b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)) return new Response("png only", { status: 415 });
  await env.ICONS.put("card:" + name, buf);
  return new Response("ok");
}

// GET /card/название.png - картинка-превью
async function serveCard({ params, env }) {
  let n = String(params.name || "");
  try { n = decodeURIComponent(n); } catch (e) {}
  n = n.replace(/\.png$/i, "").trim().toLowerCase();
  const buf = await env.ICONS.get("card:" + n, "arrayBuffer");
  if (!buf) return new Response("no card", { status: 404 });
  return new Response(buf, { headers: { "content-type": "image/png", "cache-control": "public, max-age=600" } });
}

// GET /icon/название.png - отдаёт сохранённую иконку
async function serveIcon({ params, env }) {
  let n = String(params.name || "");
  try { n = decodeURIComponent(n); } catch (e) {}
  n = n.replace(/\.png$/i, "").trim().toLowerCase();
  const buf = await env.ICONS.get("icon:" + n, "arrayBuffer");
  if (!buf) return new Response("no icon", { status: 404 });
  return new Response(buf, { headers: { "content-type": "image/png", "cache-control": "public, max-age=3600" } });
}

async function previewPage({ params, request, env }) {
  let name = String(params.name || "");
  try { name = decodeURIComponent(name); } catch (e) {}
  name = name.trim().slice(0, 80);
  const origin = new URL(request.url).origin;
  let title = name || "Nova Store", desc = "Приложение в Nova Store";
  try {
    const r = await fetch(OVERLAY, { cf: { cacheTtl: 60 } });
    if (r.ok) {
      const card = findPreview(await r.text(), name);
      if (card) { title = card.name; if (card.preview) desc = card.preview; }
    }
  } catch (e) {}
  const key = name.toLowerCase();
  const hasCard = await env.ICONS.get("card:" + key, "arrayBuffer");
  const hasIcon = hasCard ? null : await env.ICONS.get("icon:" + key, "arrayBuffer");
  const image = hasCard ? origin + "/card/" + encodeURIComponent(key) + ".png"
    : hasIcon ? origin + "/icon/" + encodeURIComponent(key) + ".png" : origin + "/store_icon_web.png";
  const wide = !!hasCard;
  const dest = "/?app=" + encodeURIComponent(name);
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<title>${esc(title)} | Nova Store</title>
<meta property="og:site_name" content="Nova Store">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:url" content="${esc(origin + "/a/" + encodeURIComponent(name))}">
<meta property="og:image:width" content="${wide ? 1200 : 192}">
<meta property="og:image:height" content="${wide ? 630 : 192}">
<meta name="twitter:card" content="${wide ? "summary_large_image" : "summary"}">
<meta http-equiv="refresh" content="0;url=${esc(dest)}">
</head><body style="background:#121316;color:#eff0f5;font-family:sans-serif">
<script>location.replace(${JSON.stringify(dest)})</script>
<a href="${esc(dest)}" style="color:#aec2ff">Открыть ${esc(title)}</a></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    if (p === "/api/icon" && request.method === "POST") return uploadIcon({ request, env });
    if (p === "/api/card" && request.method === "POST") return uploadCard({ request, env });
    let m;
    if (request.method === "GET" && (m = p.match(/^\/card\/([^/]+)$/))) return serveCard({ params: { name: m[1] }, env });
    if (request.method === "GET" && (m = p.match(/^\/icon\/([^/]+)$/))) return serveIcon({ params: { name: m[1] }, env });
    if (request.method === "GET" && (m = p.match(/^\/a\/([^/]+)$/))) return previewPage({ params: { name: m[1] }, request, env });
    return env.ASSETS.fetch(request);
  },
};
