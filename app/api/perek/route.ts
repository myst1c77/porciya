import { env } from "cloudflare:workers";
import { access, reply } from "../common";
import { productSchema } from "../../model";
export const dynamic = "force-dynamic";
const base = "https://perek.us/api/v1/foods";
const toHex = (arr: Uint8Array) =>
  Array.from(arr, (x) => x.toString(16).padStart(2, "0")).join("");
const fromHex = (s: string) =>
  Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
async function cipher(owner: string, input: string, decrypt = false) {
  if (!env.CATALOG_KEY_ENCRYPTION) throw new Error("Missing configuration");
  const key = await crypto.subtle.importKey(
    "raw",
    fromHex(env.CATALOG_KEY_ENCRYPTION),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  const iv = decrypt
    ? fromHex(input.slice(0, 24))
    : crypto.getRandomValues(new Uint8Array(12));
  const params = {
    name: "AES-GCM",
    iv,
    additionalData: new TextEncoder().encode(owner),
  };
  if (decrypt)
    return new TextDecoder().decode(
      await crypto.subtle.decrypt(params, key, fromHex(input.slice(24))),
    );
  return (
    toHex(iv) +
    toHex(
      new Uint8Array(
        await crypto.subtle.encrypt(
          params,
          key,
          new TextEncoder().encode(input),
        ),
      ),
    )
  );
}
function upstreamError(r: Response) {
  const after = Number(r.headers.get("Retry-After") || 60);
  if (r.status === 429)
    return reply(
      {
        error: "Лимит perek.us исчерпан. Повтори поиск позже.",
        retryAfter: Math.min(86400, Math.max(1, after)),
      },
      429,
    );
  if (r.status === 401 || r.status === 403)
    return reply(
      { error: "perek.us отклонил ключ. Проверь его в настройках." },
      422,
    );
  return reply({ error: "perek.us временно недоступен." }, 502);
}
const query = (path: string, key: string) =>
  fetch(base + path, {
    headers: { "X-Api-Key": key },
    signal: AbortSignal.timeout(7000),
  });
export async function POST(req: Request) {
  const a = await access(req);
  if (a instanceof Response) return a;
  const b = (await req.json().catch(() => null)) as { key?: unknown } | null;
  if (
    typeof b?.key !== "string" ||
    b.key.trim().length < 8 ||
    b.key.length > 512
  )
    return reply({ error: "Проверь ключ API." }, 400);
  if (!env.CATALOG_KEY_ENCRYPTION)
    return reply(
      { error: "Защищённое подключение доступно на опубликованном сайте." },
      503,
    );
  const key = b.key.trim();
  try {
    const r = await query(
      "/suggest?q=" + encodeURIComponent("молоко") + "&limit=1",
      key,
    );
    if (!r.ok) return upstreamError(r);
    await a.db
      .prepare(
        "INSERT INTO catalog_keys(owner,ciphertext) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET ciphertext=excluded.ciphertext",
      )
      .bind(a.owner, await cipher(a.owner, key))
      .run();
    return reply({ ok: true });
  } catch {
    return reply({ error: "Не удалось проверить ключ. Попробуй позже." }, 503);
  }
}
export async function DELETE(req: Request) {
  const a = await access(req);
  if (a instanceof Response) return a;
  await a.db
    .prepare("DELETE FROM catalog_keys WHERE owner=?")
    .bind(a.owner)
    .run();
  return reply({ ok: true });
}
export async function GET(req: Request) {
  const a = await access(req);
  if (a instanceof Response) return a;
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 100)
    return reply({ error: "Введи от 2 до 100 символов." }, 400);
  try {
    const row = await a.db
      .prepare("SELECT ciphertext FROM catalog_keys WHERE owner=?")
      .bind(a.owner)
      .first<{ ciphertext: string }>();
    const key = row
      ? await cipher(a.owner, row.ciphertext, true)
      : env.PEREK_API_KEY;
    if (!key) return reply({ error: "Подключи perek.us в настройках." }, 400);
    const barcode = /^\d{8,14}$/.test(q);
    const r = await query(
      barcode
        ? "/barcode/" + q
        : "/search?market=ru&limit=12&q=" + encodeURIComponent(q),
      key,
    );
    if (r.status === 404) return reply({ foods: [] });
    if (!r.ok) return upstreamError(r);
    const b = (await r.json()) as any;
    const foods = (
      barcode ? (b.food ? [b.food] : []) : (b.foods ?? [])
    ).flatMap((x: any) => {
      const m = x.per100 || {};
      const item = productSchema.safeParse({
        id: "pk:" + (x.id || q),
        name: x.name,
        brand: x.brand?.name || "",
        unit: x.unit || "г",
        source: "perek.us",
        url: x.url || "https://perek.us",
        kcal: m.kcal,
        p: m.protein,
        f: m.fat,
        c: m.carbs,
      });
      return item.success ? [item.data] : [];
    });
    return reply({ foods });
  } catch {
    return reply(
      { error: "perek.us не ответил. Встроенный каталог доступен." },
      503,
    );
  }
}
