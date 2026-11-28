import assert from "node:assert/strict";
import test from "node:test";
import { isDay, portion, recipeProduct, weekOf } from "../app/model.ts";

const flour = { id: "flour", name: "Мука", brand: "", source: "Тест", unit: "г", kcal: 300, p: 10, f: 4, c: 56 };
const oil = { ...flour, id: "oil", name: "Масло", kcal: 900, p: 0, f: 100, c: 0 };
function assertNutrients(actual, expected) {
  for (const [key, value] of Object.entries(expected)) {
    assert.ok(Math.abs(actual[key] - value) < 1e-9, key);
  }
}

const lines = [
  { food: flour, amount: 200, retained: 100 },
  { food: oil, amount: 20, retained: 50 },
];

test("Порция продукта пересчитывается с указанной на этикетке базы", () => {
  for (const unit of ["г", "мл"]) {
    assert.deepEqual(portion({ ...flour, unit }, 25), { kcal: 75, p: 2.5, f: 1, c: 14 });
  }
});

test("Две штуки из пяти включают две пятых КБЖУ, в том числе оставшееся масло", () => {
  const food = recipeProduct("batch", { name: "Оладьи", unit: "шт", yield: 5, lines });
  const serving = portion(food, 2);
  const expected = { kcal: 276, p: 8, f: 7.2, c: 44.8 };
  assertNutrients(serving, expected);
});

test("Для взвешенной порции используется вес готового блюда", () => {
  const food = recipeProduct("batch", { name: "Оладьи", unit: "г", yield: 300, lines });
  assertNutrients(portion(food, 150), { kcal: 345, p: 10, f: 9, c: 56 });
});

test("Календарь отклоняет несуществующие даты и учитывает смену года", () => {
  assert.equal(isDay("2025-02-29"), false);
  assert.equal(isDay("2024-02-29"), true);
  assert.equal(weekOf("2027-01-01")[0], "2026-12-28");
  assert.equal(weekOf("2027-01-01")[6], "2027-01-03");
});
