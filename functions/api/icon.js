// POST /api/icon?name=Название   (заголовок X-Token, тело - PNG)
// Магазин присылает сюда иконку приложения. APK на сервере не хранятся.
export async function onRequestPost({ request, env }) {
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
