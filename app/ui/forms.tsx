"use client";
import { useState, useRef } from "react";
import { Plus, X, ChevronLeft, KeyRound, ExternalLink } from "lucide-react";
import {
  dateLabel,
  format,
  mealNames,
  portion,
  recipeProduct,
  initialGoals,
  type Product,
  type Recipe,
  type Line,
  type Entry,
  type Row,
  type Library,
  type Totals,
} from "../model";
import {
  basis,
  Finder,
  NumberField,
  NutrientStrip,
  request,
  Source,
} from "./common";

type Writer = (
  kind: string,
  id: string,
  day: string,
  rev: number,
  value: unknown,
  remove?: boolean,
) => Promise<void>;
type Common = { write: Writer; done: () => void };
function useSubmit() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    lock = useRef(false);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e: any) {
      setError(e.message || "Не удалось сохранить.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}
const msg = (s: string) =>
  s && (
    <p className="formError" role="alert">
      {s}
    </p>
  );
export function LabelForm({
  existing,
  write,
  saved,
  back,
}: {
  existing?: Row<Product>;
  write: Writer;
  saved: (f: Product) => void;
  back?: () => void;
}) {
  const old = existing?.value;
  const [id] = useState(() => existing?.id ?? crypto.randomUUID());
  const [name, setName] = useState(old?.name ?? ""),
    [brand, setBrand] = useState(old?.brand ?? ""),
    [unit, setUnit] = useState<"г" | "мл">(old?.unit === "мл" ? "мл" : "г"),
    [barcode, setBarcode] = useState(old?.barcode ?? "");
  const [values, setValues] = useState(
    Object.fromEntries(
      (["kcal", "p", "f", "c"] as const).map((k) => [
        k,
        old ? String(old[k]) : "",
      ]),
    ),
  );
  const save = useSubmit();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(async () => {
          const food: Product = {
            id,
            name: name.trim(),
            brand: brand.trim(),
            source: "Моя этикетка",
            unit,
            kcal: +values.kcal,
            p: +values.p,
            f: +values.f,
            c: +values.c,
            ...(barcode ? { barcode } : {}),
          };
          await write("food", id, "", existing?.rev ?? 0, food);
          saved(food);
        });
      }}
    >
      {back && (
        <button type="button" className="backBtn" onClick={back}>
          <ChevronLeft size={15} /> Назад
        </button>
      )}
      <label className="field">
        Название
        <input
          autoFocus
          required
          maxLength={160}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Например, котлеты Пожарские"
        />
      </label>
      <div className="formGrid">
        <label className="field">
          Бренд
          <input
            maxLength={120}
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="По желанию"
          />
        </label>
        <label className="field">
          Штрихкод
          <input
            inputMode="numeric"
            pattern="[0-9]{4,14}"
            maxLength={14}
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            placeholder="По желанию"
          />
        </label>
      </div>
      <label className="field">
        Значения на упаковке
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as "г" | "мл")}
        >
          <option value="г">На 100 граммов</option>
          <option value="мл">На 100 миллилитров</option>
        </select>
      </label>
      <div className="formGrid">
        {(
          [
            ["kcal", "Калории", "ккал", 950],
            ["p", "Белки", "г", 100],
            ["f", "Жиры", "г", 100],
            ["c", "Углеводы", "г", 100],
          ] as const
        ).map(([key, label, u, m]) => (
          <NumberField
            key={key}
            label={label}
            unit={u}
            max={m}
            value={values[key]}
            onChange={(v) => setValues({ ...values, [key]: v })}
          />
        ))}
      </div>
      {msg(save.error)}
      <button className="primary full" disabled={save.busy}>
        {save.busy ? "Сохраняю…" : "Сохранить продукт"}
      </button>
    </form>
  );
}
export function PortionForm({
  food,
  entry,
  day,
  meal,
  write,
  done,
  back,
}: {
  food: Product;
  entry?: Row<Entry>;
  day: string;
  meal: (typeof mealNames)[number];
  back?: () => void;
} & Common) {
  const [id] = useState(() => entry?.id ?? crypto.randomUUID()),
    [amount, setAmount] = useState(
      String(entry?.value.amount ?? (food.unit === "шт" ? 1 : 100)),
    ),
    [chosen, setChosen] = useState(meal),
    [confirm, setConfirm] = useState(false);
  const save = useSubmit();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(async () => {
          await write("entry", id, day, entry?.rev ?? 0, {
            food,
            amount: +amount,
            meal: chosen,
          });
          done();
        });
      }}
    >
      {back && (
        <button type="button" onClick={back} className="backBtn">
          <ChevronLeft size={15} /> К выбору продукта
        </button>
      )}
      <div className="chosenFood">
        <small>{food.brand || food.source}</small>
        <h3>{food.name}</h3>
        <p>
          {format(food.kcal)} ккал на {basis(food)} · <Source food={food} />
        </p>
      </div>
      <p className="portionDate">
        {dateLabel(day, { weekday: "long", day: "numeric", month: "long" })}
      </p>
      <div className="formGrid">
        <NumberField
          label="Размер порции"
          value={amount}
          onChange={setAmount}
          min={0.001}
          unit={food.unit}
        />
        <label className="field">
          Приём пищи
          <select
            value={chosen}
            onChange={(e) => setChosen(e.target.value as typeof chosen)}
          >
            {mealNames.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <NutrientStrip values={portion(food, +amount || 0)} />
      {msg(save.error)}
      <button className="primary full" disabled={save.busy}>
        {save.busy
          ? "Сохраняю…"
          : entry
            ? "Сохранить изменения"
            : "Добавить в дневник"}
      </button>
      {entry && (
        <button
          className="danger"
          type="button"
          disabled={save.busy}
          onClick={() =>
            confirm
              ? void save.run(async () => {
                  await write("entry", id, day, entry.rev, entry.value, true);
                  done();
                })
              : setConfirm(true)
          }
        >
          {confirm
            ? "Подтвердить удаление «" + food.name + "»"
            : "Удалить запись"}
        </button>
      )}
    </form>
  );
}
export function RecipeForm({
  existing,
  library,
  selected,
  write,
  done,
}: { existing?: Row<Recipe>; library: Library; selected: Product[] } & Common) {
  const old = existing?.value;
  const [id] = useState(() => existing?.id ?? crypto.randomUUID()),
    [name, setName] = useState(old?.name ?? ""),
    [unit, setUnit] = useState<"г" | "шт">(old?.unit ?? "г"),
    [out, setOut] = useState(old ? String(old.yield) : "");
  const [lines, setLines] = useState<(Line & { key: string })[]>(
      () => old?.lines.map((l) => ({ ...l, key: crypto.randomUUID() })) ?? [],
    ),
    [mode, setMode] = useState<"main" | "find" | "label">("main");
  const save = useSubmit();
  function add(food: Product) {
    setLines([
      ...lines,
      {
        food,
        amount: food.unit === "шт" ? 1 : 100,
        retained: 100,
        key: crypto.randomUUID(),
      },
    ]);
    setMode("main");
  }
  if (mode === "label")
    return <LabelForm write={write} saved={add} back={() => setMode("find")} />;
  if (mode === "find")
    return (
      <>
        <button className="backBtn" onClick={() => setMode("main")}>
          <ChevronLeft size={15} /> К рецепту
        </button>
        <Finder
          library={library}
          selected={selected}
          onPick={add}
          onManual={() => setMode("label")}
        />
      </>
    );
  const recipe: Recipe = {
    name: name.trim(),
    yield: +out,
    unit,
    lines: lines.map(({ key, ...l }) => l),
  };
  const estimate = out && +out > 0 ? recipeProduct(id, recipe) : null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(async () => {
          if (!lines.length) throw Error("Добавь хотя бы один ингредиент.");
          await write("recipe", id, "", existing?.rev ?? 0, recipe);
          done();
        });
      }}
    >
      <label className="field">
        Название рецепта
        <input
          required
          value={name}
          maxLength={160}
          onChange={(e) => setName(e.target.value)}
          placeholder="Например, домашние наггетсы"
        />
      </label>
      <h3 className="formSection">Ингредиенты</h3>
      {lines.map((l, i) => (
        <div className="ingredient" key={l.key}>
          <div className="ingredientHead">
            <b>{l.food.name}</b>
            <button
              type="button"
              className="iconBtn"
              aria-label={"Убрать " + l.food.name}
              onClick={() => setLines(lines.filter((_, j) => i !== j))}
            >
              <X size={16} />
            </button>
          </div>
          <div className="formGrid">
            <NumberField
              label="Количество"
              unit={l.food.unit}
              value={l.amount ? String(l.amount) : ""}
              onChange={(v) =>
                setLines(
                  lines.map((r, j) => (i === j ? { ...r, amount: +v } : r)),
                )
              }
              min={0.001}
            />
            <NumberField
              label="Осталось в блюде"
              unit="%"
              value={String(l.retained)}
              max={100}
              onChange={(v) =>
                setLines(
                  lines.map((r, j) => (i === j ? { ...r, retained: +v } : r)),
                )
              }
            />
          </div>
          <Source food={l.food} />
        </div>
      ))}
      <button
        type="button"
        className="secondary"
        onClick={() => setMode("find")}
      >
        <Plus size={17} /> Добавить ингредиент
      </button>
      <h3 className="formSection">Выход готового блюда</h3>
      <div className="formGrid">
        <label className="field">
          Как считать порции
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as "шт" | "г")}
          >
            <option value="г">По весу</option>
            <option value="шт">По штукам</option>
          </select>
        </label>
        <NumberField
          label={unit === "шт" ? "Количество в партии" : "Готовый вес"}
          min={0.001}
          value={out}
          onChange={setOut}
          unit={unit}
        />
      </div>
      {estimate && lines.length > 0 && (
        <>
          <p className="hint">На {basis(estimate)}</p>
          <NutrientStrip values={estimate} />
        </>
      )}
      {msg(save.error)}
      <button className="primary full" disabled={save.busy}>
        {save.busy ? "Сохраняю…" : "Сохранить рецепт"}
      </button>
    </form>
  );
}
export function Settings({
  library,
  write,
  done,
  refresh,
}: { library: Library; refresh: () => Promise<void> } & Common) {
  const current = library.goals?.value ?? initialGoals;
  const [initialRev] = useState(library.goals?.rev ?? 0);
  const [v, setV] = useState(
      Object.fromEntries(
        Object.entries(current).map(([k, x]) => [k, String(x)]),
      ),
    ),
    [key, setKey] = useState(""),
    [info, setInfo] = useState(""),
    [unlink, setUnlink] = useState(false);
  const save = useSubmit(),
    connection = useSubmit();
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save.run(async () => {
            await write(
              "goals",
              "goals",
              "",
              initialRev,
              Object.fromEntries(Object.entries(v).map(([k, x]) => [k, +x])),
            );
            done();
          });
        }}
      >
        <h3 className="formSection first">Мои цели на день</h3>
        <div className="formGrid">
          {(
            [
              ["kcal", "Энергия", "ккал"],
              ["p", "Белки", "г"],
              ["f", "Жиры", "г"],
              ["c", "Углеводы", "г"],
            ] as const
          ).map(([k, l, u]) => (
            <NumberField
              key={k}
              min={0.1}
              label={l}
              unit={u}
              value={v[k]}
              onChange={(n) => setV({ ...v, [k]: n })}
            />
          ))}
        </div>
        <button
          className="textBtn"
          type="button"
          onClick={() =>
            setV({
              ...v,
              kcal: String(Math.round(4 * +v.p + 9 * +v.f + 4 * +v.c)),
            })
          }
        >
          Рассчитать калории по БЖУ
        </button>
        {msg(save.error)}
        <button className="primary full" disabled={save.busy}>
          Сохранить цели
        </button>
      </form>
      <div className="settingsConnect">
        <h3 className="formSection">
          <KeyRound size={18} /> Каталог perek.us
        </h3>
        <p className="hint">
          {library.connected
            ? "Подключён для поиска по названию и штрихкоду."
            : "Дополнительный российский каталог. Для подключения нужен личный ключ."}{" "}
          <a
            href="https://app.perek.us/developers"
            target="_blank"
            rel="noreferrer"
          >
            Кабинет perek.us <ExternalLink size={12} />
          </a>
        </p>
        {library.connected ? (
          <button
            className="secondary"
            disabled={connection.busy}
            onClick={() =>
              unlink
                ? void connection.run(async () => {
                    await request("/api/perek", { method: "DELETE" });
                    setUnlink(false);
                    setInfo("Ключ удалён.");
                    await refresh();
                  })
                : setUnlink(true)
            }
          >
            {unlink ? "Подтвердить удаление ключа" : "Отключить perek.us"}
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void connection.run(async () => {
                await request("/api/perek", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ key }),
                });
                setKey("");
                setInfo("Каталог подключён.");
                await refresh();
              });
            }}
          >
            <label className="field">
              Ключ API
              <input
                type="password"
                autoComplete="off"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                required
                minLength={8}
                maxLength={512}
              />
            </label>
            <button className="secondary" disabled={connection.busy}>
              {connection.busy ? "Проверяю…" : "Подключить каталог"}
            </button>
          </form>
        )}
        {msg(connection.error)}
        {info && (
          <p className="hint" role="status">
            {info}
          </p>
        )}
      </div>
    </>
  );
}
