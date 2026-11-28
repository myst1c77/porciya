import { env } from "cloudflare:workers";
import { z } from "zod";
import { access, reply } from "../common";
import {
  entrySchema,
  productSchema,
  recipeSchema,
  goalSchema,
  isDay,
  weekOf,
} from "../../model";
export const dynamic = "force-dynamic";
const kinds = ["entry", "food", "recipe", "goals"] as const;
const schema = {
  entry: entrySchema,
  food: productSchema,
  recipe: recipeSchema,
  goals: goalSchema,
};
const change = z.object({
  id: z.string().uuid().or(z.literal("goals")),
  kind: z.enum(kinds),
  day: z.string(),
  rev: z.number().int().nonnegative(),
  value: z.unknown(),
  remove: z.boolean().optional(),
});
export async function GET(req: Request) {
  const a = await access(req);
  if (a instanceof Response) return a;
  const day = new URL(req.url).searchParams.get("day") || "";
  if (!isDay(day)) return reply({ error: "Проверь дату." }, 400);
  const week = weekOf(day);
  const [rows, days, key] = await a.db.batch<{
    id: string;
    kind: string;
    day: string;
    value: string;
    rev: number;
  }>([
    a.db
      .prepare(
        "SELECT id,kind,day,value,rev FROM records WHERE owner=? AND value!='null' AND (kind!='entry' OR day=?) ORDER BY rowid",
      )
      .bind(a.owner, day),
    a.db
      .prepare(
        "SELECT DISTINCT day FROM records WHERE owner=? AND kind='entry' AND value!='null' AND day BETWEEN ? AND ?",
      )
      .bind(a.owner, week[0], week[6]),
    a.db
      .prepare("SELECT 1 AS connected FROM catalog_keys WHERE owner=?")
      .bind(a.owner),
  ]);
  const r = rows.results.map((x) => ({
    ...x,
    value: JSON.parse(String(x.value)),
  }));
  return reply({
    entries: r.filter((x) => x.kind === "entry"),
    foods: r.filter((x) => x.kind === "food"),
    recipes: r.filter((x) => x.kind === "recipe"),
    goals: r.find((x) => x.kind === "goals") ?? null,
    days: days.results.map((x) => x.day),
    connected: !!key.results.length || !!env.PEREK_API_KEY,
  });
}
export async function POST(req: Request) {
  const a = await access(req);
  if (a instanceof Response) return a;
  const input = change.safeParse(await req.json().catch(() => null));
  if (!input.success) return reply({ error: "Проверь данные записи." }, 400);
  const { kind, id, rev, day, remove, value } = input.data;
  if (
    (kind === "goals") !== (id === "goals") ||
    (kind === "entry" ? !isDay(day) : day !== "") ||
    (remove && (kind === "goals" || !rev))
  )
    return reply({ error: "Некорректная запись." }, 400);
  const check = schema[kind].safeParse(value);
  if (!remove && !check.success)
    return reply({ error: "Проверь название, количество и КБЖУ." }, 400);
  const body = JSON.stringify(remove ? null : check.data);
  const op =
    rev === 0
      ? a.db
          .prepare(
            "INSERT INTO records(owner,id,kind,day,value,rev) VALUES(?,?,?,?,?,1) ON CONFLICT DO NOTHING",
          )
          .bind(a.owner, id, kind, day, body)
      : a.db
          .prepare(
            "UPDATE records SET value=?,rev=rev+1 WHERE owner=? AND id=? AND kind=? AND day=? AND rev=?",
          )
          .bind(body, a.owner, id, kind, day, rev);
  const result = await op.run();
  if (!result.meta.changes) {
    const old = await a.db
      .prepare("SELECT kind,day,value,rev FROM records WHERE owner=? AND id=?")
      .bind(a.owner, id)
      .first();
    if (
      old?.rev === rev + 1 &&
      old.kind === kind &&
      old.day === day &&
      old.value === body
    )
      return reply({ rev: old.rev });
    return reply(
      {
        error:
          "На другом устройстве запись уже изменилась. Дневник обновлён. Открой запись ещё раз.",
      },
      409,
    );
  }
  return reply({ rev: rev + 1 });
}
