// GET /icon/название.png - отдаёт сохранённую иконку
export async function onRequestGet({ params, env }) {
  let n = String(params.name || "");
  try { n = decodeURIComponent(n); } catch (e) {}
  n = n.replace(/\.png$/i, "").trim().toLowerCase();
  const buf = await env.ICONS.get("icon:" + n, "arrayBuffer");
  if (!buf) return new Response("no icon", { status: 404 });
  return new Response(buf, { headers: { "content-type": "image/png", "cache-control": "public, max-age=3600" } });
}
