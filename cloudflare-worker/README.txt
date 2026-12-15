Вариант для Cloudflare Workers (если создан проект через Create application -> Workers).
В Settings -> Build: Root directory = cloudflare-worker, Deploy command = npx wrangler deploy.
В wrangler.jsonc поле "name" должно совпадать с именем вашего Worker.
Секрет: Settings -> Variables and Secrets -> UPLOAD_TOKEN (тип Secret).
