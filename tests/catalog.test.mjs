import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { productSchema } from "../app/model.ts";

const read = (file) => JSON.parse(readFileSync(new URL("../public/" + file, import.meta.url)));

test("Штрихкоды уникальны, КБЖУ и единицы согласованы с метаданными снимка", () => {
  const seen = new Set();
  const counts = { "г": 0, "мл": 0, "?": 0 };
  const rows = read("catalog/products.json");
  const meta = read("catalog/meta.json");
  for (const [barcode, name, , kcal, p, f, c, unit = "г"] of rows) {
    assert.match(barcode, /^\d{4,15}$/);
    assert.ok(!seen.has(barcode), barcode);
    seen.add(barcode);
    assert.ok(name.trim().length > 0, barcode);
    assert.ok([kcal, p, f, c].every((n) => Number.isFinite(n) && n >= 0), barcode);
    assert.ok(Object.hasOwn(counts, unit), barcode);
    counts[unit]++;
  }
  assert.equal(rows.length, meta.count);
  assert.deepEqual(counts, meta.unitCounts);
});

test("У каждой базовой и фирменной карточки есть источник и собственный ID", () => {
  const ids = new Set();
  for (const product of [...read("basics.json"), ...read("selection.json")]) {
    productSchema.parse(product);
    assert.ok(product.url?.startsWith("https://"));
    assert.ok(!ids.has(product.id), product.id);
    ids.add(product.id);
  }
});
