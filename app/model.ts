import { z } from "zod";

export const mealNames = ["Завтрак", "Обед", "Ужин", "Перекус"] as const;
export const nutrients = ["kcal", "p", "f", "c"] as const;
export type Nutrient = (typeof nutrients)[number];
export type Totals = Record<Nutrient, number>;
export const zero: Totals = { kcal: 0, p: 0, f: 0, c: 0 };
export const initialGoals: Totals = { p: 160, f: 65, c: 155, kcal: 1845 };
export const format = (n: number, digits = 1) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: digits });
const val = z.number().finite().min(0).max(10000000);
const positive = z.number().finite().positive().max(100000);
const title = z.string().trim().min(1).max(320);
const https = z
  .string()
  .url()
  .max(1200)
  .refine((s) => s.startsWith("https://"));
const productShape = {
  id: z.string().max(240),
  name: title,
  brand: z.string().max(320),
  unit: z.enum(["г", "мл", "шт"]),
  kcal: val,
  p: val,
  f: val,
  c: val,
  source: z.string().max(90),
  url: https.optional(),
  basisUnclear: z.boolean().optional(),
  barcode: z
    .string()
    .regex(/^\d{4,15}$/)
    .optional(),
};
export const productSchema = z.object(productShape);
export type Product = z.infer<typeof productSchema>;
export const lineSchema = z.object({
  food: productSchema,
  amount: positive,
  retained: z.number().finite().min(0).max(100),
});
export type Line = z.infer<typeof lineSchema>;
export const recipeSchema = z.object({
  name: title,
  unit: z.enum(["г", "шт"]),
  yield: positive,
  lines: z.array(lineSchema).min(1).max(80),
});
export type Recipe = z.infer<typeof recipeSchema>;
export const entrySchema = z.object({
  food: productSchema,
  amount: positive,
  meal: z.enum(mealNames),
});
export type Entry = z.infer<typeof entrySchema>;
export const goalSchema = z.object({
  kcal: positive,
  p: positive,
  f: positive,
  c: positive,
});
export type Row<T> = {
  id: string;
  kind: string;
  day: string;
  value: T;
  rev: number;
};
export type Library = {
  entries: Row<Entry>[];
  foods: Row<Product>[];
  recipes: Row<Recipe>[];
  goals: Row<Totals> | null;
  connected: boolean;
  days: string[];
};
export const empty: Library = {
  entries: [],
  foods: [],
  recipes: [],
  goals: null,
  connected: false,
  days: [],
};
export function portion(food: Product, amount: number): Totals {
  const factor = amount / (food.unit === "шт" ? 1 : 100);
  return {
    kcal: food.kcal * factor,
    p: food.p * factor,
    f: food.f * factor,
    c: food.c * factor,
  };
}
export function sum(totals: Totals[]): Totals {
  return totals.reduce(
    (a, b) => ({
      kcal: a.kcal + b.kcal,
      p: a.p + b.p,
      f: a.f + b.f,
      c: a.c + b.c,
    }),
    { ...zero },
  );
}
export function recipeProduct(id: string, r: Recipe): Product {
  const all = sum(
    r.lines.map((l) => portion(l.food, (l.amount * l.retained) / 100)),
  );
  const factor = (r.unit === "шт" ? 1 : 100) / r.yield;
  return {
    id,
    name: r.name,
    brand: "Домашний рецепт",
    unit: r.unit,
    source: "Мой рецепт",
    kcal: all.kcal * factor,
    p: all.p * factor,
    f: all.f * factor,
    c: all.c * factor,
  };
}
export function dayKey(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function dayOffset(s: string, delta: number) {
  const d = new Date(s + "T12:00:00");
  d.setDate(d.getDate() + delta);
  return dayKey(d);
}
export function weekOf(s: string) {
  const first = dayOffset(s, -((new Date(s + "T12:00:00").getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => dayOffset(first, i));
}
export function dateLabel(s: string, opts: Intl.DateTimeFormatOptions) {
  return new Date(s + "T12:00:00").toLocaleDateString("ru-RU", opts);
}
export const isDay = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && dayKey(new Date(s + "T12:00:00")) === s;
