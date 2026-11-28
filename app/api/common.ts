import { getChatGPTUser } from "../chatgpt-auth";
import { env } from "cloudflare:workers";
export function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function access(req: Request) {
  const origin = req.headers.get("origin");
  if (
    req.method !== "GET" &&
    (req.headers.get("sec-fetch-site") === "cross-site" ||
      (origin &&
        new URL(req.url).origin !== origin &&
        new URL(req.url).host !== new URL(origin).host))
  )
    return reply({ error: "Открой дневник в своей вкладке." }, 403);
  const u = await getChatGPTUser();
  if (!u) return reply({ error: "Для дневника нужен вход в ChatGPT." }, 401);
  if (!env.DB) return reply({ error: "Хранилище временно недоступно." }, 503);
  return { owner: u.userId, db: env.DB };
}
