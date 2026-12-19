// POST /api/size?name=Название (X-Token, тело - текст, например "12,3 МБ"): магазин присылает вес APK.
// GET  /api/size?name=Название - сайт берёт текст и показывает.
export async function onRequestPost({ request, env }) {
  if (!env.UPLOAD_TOKEN || request.headers.get("X-Token") !== env.UPLOAD_TOKEN)
    return new Response("forbidden", { status: 403 });
  const name = (new URL(request.url).searchParams.get("name") || "").trim().toLowerCase();
  const text = (await request.text()).trim().slice(0, 40);
  if (!name || name.length > 80 || !text) return new Response("bad", { status: 400 });
  await env.ICONS.put("size:" + name, text);
  return new Response("ok");
}
export async function onRequestGet({ request, env }) {
  const name = (new URL(request.url).searchParams.get("name") || "").trim().toLowerCase();
  const v = name ? await env.ICONS.get("size:" + name) : null;
  return new Response(v || "", { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=60" } });
}
