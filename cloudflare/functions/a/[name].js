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

export async function onRequestGet({ params, request, env }) {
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
<meta name="twitter:card" content="summary">
<meta http-equiv="refresh" content="0;url=${esc(dest)}">
</head><body style="background:#121316;color:#eff0f5;font-family:sans-serif">
<script>location.replace(${JSON.stringify(dest)})</script>
<a href="${esc(dest)}" style="color:#aec2ff">Открыть ${esc(title)}</a></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}
