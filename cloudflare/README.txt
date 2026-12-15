Сайт и сервер Nova Store на Cloudflare Pages (бесплатно, карта не нужна).
Pages Functions - это те же Workers, отдельно Worker создавать не надо.

Что здесь:
  index.html                 - сайт (веб-версия магазина, читает overlay.txt)
  store_icon_web.png         - иконка магазина для шапки и запасного превью
  functions/api/icon.js      - приём иконок от магазина (POST /api/icon, нужен токен)
  functions/icon/[name].js   - отдача иконок (GET /icon/название.png)
  functions/a/[name].js      - страница-превью для ссылок (GET /a/Название): иконка + название + описание

Подробная инструкция - в ответе в чате. Коротко:
 1) Залить папку cloudflare в GitHub (например в репозиторий рядом с overlay.txt).
 2) Cloudflare -> Workers & Pages -> Create -> Pages -> Connect to Git, Root directory = cloudflare.
 3) Settings -> Bindings -> KV namespace: переменная ICONS (создать хранилище KV).
 4) Settings -> Variables and Secrets: UPLOAD_TOKEN = длинный случайный пароль.
 5) В UpdateChecker.java вписать SERVER_URL и SERVER_TOKEN, пересобрать магазин.
