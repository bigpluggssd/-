// Nova Store: сайт (public/) + маленький сервер на одном Worker.
//   POST /api/icon?name=...   (X-Token, тело PNG)  - магазин присылает иконку
//   POST /api/size?name=...   (X-Token, тело текст) - магазин присылает вес APK, например "12,3 МБ"
//   GET  /api/size?name=...                          - сайт берёт вес
//   GET  /icon/название.png                          - отдаёт иконку
//   GET  /a/Название                                 - страница-превью для ссылок в мессенджерах
const OVERLAY = "https://raw.githubusercontent.com/bigpluggssd/-/main/overlay.txt";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const key = (u, k) => (u.searchParams.get(k) || "").trim().toLowerCase();
const authed = (request, env) => env.UPLOAD_TOKEN && request.headers.get("X-Token") === env.UPLOAD_TOKEN;

async function iconPost(request, env) {
  if (!authed(request, env)) return new Response("forbidden", { status: 403 });
  const name = key(new URL(request.url), "name");
  if (!name || name.length > 80) return new Response("bad name", { status: 400 });
  const buf = await request.arrayBuffer();
  if (buf.byteLength < 100 || buf.byteLength > 300000) return new Response("bad size", { status: 413 });
  const b = new Uint8Array(buf);
  if (!(b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)) return new Response("png only", { status: 415 });
  await env.ICONS.put("icon:" + name, buf);
  return new Response("ok");
}

async function sizePost(request, env) {
  if (!authed(request, env)) return new Response("forbidden", { status: 403 });
  const name = key(new URL(request.url), "name");
  const text = (await request.text()).trim().slice(0, 40);
  if (!name || name.length > 80 || !text) return new Response("bad", { status: 400 });
  await env.ICONS.put("size:" + name, text);
  return new Response("ok");
}

async function sizeGet(request, env) {
  const name = key(new URL(request.url), "name");
  const v = name ? await env.ICONS.get("size:" + name) : null;
  return new Response(v || "", { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=60" } });
}

async function iconGet(raw, env) {
  let n = raw;
  try { n = decodeURIComponent(n); } catch (e) {}
  n = n.replace(/\.png$/i, "").trim().toLowerCase();
  const buf = await env.ICONS.get("icon:" + n, "arrayBuffer");
  if (!buf) return new Response("no icon", { status: 404 });
  return new Response(buf, { headers: { "content-type": "image/png", "cache-control": "public, max-age=3600" } });
}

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

async function appPage(raw, request, env) {
  let name = raw;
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
  const has = await env.ICONS.get("icon:" + name.toLowerCase(), "arrayBuffer");
  const image = has ? origin + "/icon/" + encodeURIComponent(name.toLowerCase()) + ".png" : origin + "/store_icon_web.png";
  const dest = "/?app=" + encodeURIComponent(name);
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<title>${esc(title)} — Nova Store</title>
<meta property="og:site_name" content="Nova Store">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:url" content="${esc(origin + "/a/" + encodeURIComponent(name))}">
<meta name="twitter:card" content="summary_large_image">
</head><body style="background:#121316;color:#eff0f5;font-family:sans-serif">
<script>location.replace(${JSON.stringify(dest)})</script>
<a href="${esc(dest)}" style="color:#aec2ff">Открыть ${esc(title)}</a></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), p = url.pathname, m = request.method;
    if (p === "/api/icon" && m === "POST") return iconPost(request, env);
    if (p === "/api/size") return m === "POST" ? sizePost(request, env) : sizeGet(request, env);
    if (p.startsWith("/icon/") && m === "GET") return iconGet(p.slice(6), env);
    if (p.startsWith("/a/") && m === "GET") return appPage(p.slice(3), request, env);
    return env.ASSETS.fetch(request);
  },
};
