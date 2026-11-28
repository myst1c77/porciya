"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  BookOpen,
  LibraryBig,
  CookingPot,
  SlidersHorizontal,
  Plus,
  CalendarDays,
  Flame,
  Sunrise,
  Sun,
  Moon,
  Apple,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Search,
  Wheat,
  Beef,
  Drumstick,
  Check,
  Utensils,
} from "lucide-react";
import {
  mealNames,
  dayKey,
  dateLabel,
  dayOffset,
  weekOf,
  empty,
  format,
  portion,
  sum,
  initialGoals,
  recipeProduct,
  type Library,
  type Product,
  type Row,
  type Entry,
  type Recipe,
} from "../model";
import { Finder, Modal, request, basis, Source } from "./common";
import { LabelForm, PortionForm, RecipeForm, Settings } from "./forms";
type Meal = (typeof mealNames)[number];
type Tab = "diary" | "foods" | "recipes";
type Panel = {
  kind: "pick" | "portion" | "label" | "recipe" | "settings";
  meal?: Meal;
  food?: Product;
  entry?: Row<Entry>;
  recipe?: Row<Recipe>;
  own?: Row<Product>;
  fromPick?: boolean;
  q?: string;
};
const nav = [
  ["diary", "Дневник", BookOpen],
  ["foods", "Продукты", LibraryBig],
  ["recipes", "Рецепты", CookingPot],
] as const;
const macros = [
  ["p", "Белки", "protein"],
  ["f", "Жиры", "fat"],
  ["c", "Углеводы", "carb"],
] as const;
const icons = [Sunrise, Sun, Moon, Apple];
function mealNow(): Meal {
  const h = new Date().getHours();
  return h < 11 ? "Завтрак" : h < 16 ? "Обед" : h < 22 ? "Ужин" : "Перекус";
}
function readTab(): Tab {
  const h = location.hash.slice(1);
  return h === "foods" || h === "recipes" ? h : "diary";
}
export default function Diary({ selected }: { selected: Product[] }) {
  const [tab, setTab] = useState<Tab>("diary"),
    [day, setDay] = useState(""),
    [loaded, setLoaded] = useState(""),
    [data, setData] = useState<Library>(empty),
    [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [panel, setPanel] = useState<Panel | null>(null);
  const [mine, setMine] = useState(false),
    [count, setCount] = useState<number | null>(null);
  const ref = useRef(0),
    dateInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setDay(dayKey(new Date()));
    setTab(readTab());
    const cb = () => setTab(readTab());
    window.addEventListener("hashchange", cb);
    return () => window.removeEventListener("hashchange", cb);
  }, []);
  useEffect(() => {
    fetch("/catalog/meta.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => {
        if (
          x &&
          typeof x === "object" &&
          "count" in x &&
          typeof x.count === "number"
        )
          setCount(x.count);
      })
      .catch(() => {});
  }, []);
  const refresh = useCallback(async () => {
    if (!day) return;
    const n = ++ref.current;
    try {
      const info = await request<Library>("/api/diary?day=" + day);
      if (n === ref.current) {
        setData(info);
        setLoaded(day);
        setError("");
      }
    } catch (e: any) {
      if (n === ref.current) setError(e.message);
    }
  }, [day]);
  useEffect(() => {
    void refresh();
    const cb = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", cb);
    window.addEventListener("focus", cb);
    const handle = setInterval(cb, 45000);
    return () => {
      ref.current++;
      document.removeEventListener("visibilitychange", cb);
      window.removeEventListener("focus", cb);
      clearInterval(handle);
    };
  }, [refresh]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2800);
    return () => clearTimeout(t);
  }, [toast]);
  const ready = !!day && loaded === day;
  function go(t: Tab) {
    setTab(t);
    location.hash = t;
    window.scrollTo({ top: 0 });
  }
  function changeDay(v: string) {
    if (v && v !== day) {
      ref.current++;
      setError("");
      setDay(v);
      setPanel(null);
    }
  }
  async function write(
    kind: string,
    id: string,
    date: string,
    rev: number,
    value: unknown,
    remove = false,
  ) {
    try {
      await request("/api/diary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id, day: date, rev, value, remove }),
      });
    } catch (e: any) {
      if (e.status === 409) {
        await refresh();
        setPanel(null);
        setToast(e.message);
      }
      throw e;
    }
    await refresh();
  }
  function finish(message: string) {
    setPanel(null);
    setToast(message);
  }
  function pick(food: Product, meal?: Meal) {
    setPanel({ kind: "portion", food, meal: meal ?? mealNow() });
  }
  const entries = ready ? data.entries : [];
  const total = sum(entries.map((e) => portion(e.value.food, e.value.amount))),
    goal = data.goals?.value ?? initialGoals;
  const recipes = data.recipes.map((r) => recipeProduct(r.id, r.value));
  const remaining = goal.kcal - total.kcal;
  const personal = Array.from(
    new Map(
      [...entries].reverse().map((r) => [r.value.food.id, r.value.food]),
    ).values(),
  ).slice(0, 3);
  const quick = personal.length ? personal : selected.slice(0, 3);
  const title =
    tab === "diary"
      ? "Дневник питания"
      : tab === "foods"
        ? "Каталог продуктов"
        : "Мои рецепты";
  const onAdd = () =>
    setPanel(
      tab === "diary"
        ? { kind: "pick", meal: mealNow() }
        : tab === "foods"
          ? { kind: "label" }
          : { kind: "recipe" },
    );
  const today = dayKey(new Date());
  return (
    <>
      <header className="topbar">
        <div className="topInner">
          <a className="brand" href="#diary" onClick={() => go("diary")}>
            <img src="/favicon.svg" alt="" />
            <span>Порция</span>
          </a>
          <nav aria-label="Разделы дневника">
            {nav.map(([t, l, Icon]) => (
              <a
                key={t}
                href={"#" + t}
                className={tab === t ? "active" : ""}
                aria-current={tab === t ? "page" : undefined}
                onClick={() => go(t)}
              >
                <Icon size={18} />
                {l}
              </a>
            ))}
          </nav>
          <button
            className="settingsBtn"
            disabled={!ready}
            aria-label="Настройки дневника"
            onClick={() => setPanel({ kind: "settings" })}
          >
            <SlidersHorizontal size={19} />
          </button>
        </div>
      </header>
      <main className="shell">
        <div className="pageHead">
          <div>
            <div className="eyeline">
              {tab === "diary" ? (
                <>
                  <CalendarDays size={15} />
                  <span className="dateTitle">
                    {day
                      ? dateLabel(day, {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                        })
                      : "Дневник"}
                  </span>
                </>
              ) : tab === "foods" ? (
                <>
                  <LibraryBig size={15} />
                  Моя библиотека
                </>
              ) : (
                <>
                  <CookingPot size={15} />
                  Домашняя кухня
                </>
              )}
            </div>
            <h1>{title}</h1>
          </div>
          <button className="primary mainAdd" onClick={onAdd} disabled={!ready}>
            <Plus size={19} />
            {tab === "diary"
              ? "Добавить еду"
              : tab === "foods"
                ? "Свой продукт"
                : "Создать рецепт"}
          </button>
        </div>
        {error && (
          <div className="notice" role="alert">
            {error}{" "}
            <button className="textBtn" onClick={refresh}>
              Обновить
            </button>
          </div>
        )}
        {tab === "diary" ? (
          <>
            <section className="summaryGrid" aria-label="Итоги дня">
              <div className="calCard">
                <div className="ringDecor" aria-hidden="true" />
                <img
                  className="heroFruit"
                  src="/citrus.webp"
                  alt=""
                  fetchPriority="high"
                />
                <div className="calContents">
                  <div className="calTitle">
                    <Flame size={19} /> Энергия за день
                  </div>
                  <div className="calNumber">
                    {ready ? format(total.kcal, 0) : "—"} <span>ккал</span>
                  </div>
                  <div className="calGoal">из {format(goal.kcal, 0)} ккал</div>
                  <div className="calProgress">
                    <i
                      style={{
                        width:
                          Math.min(100, (100 * total.kcal) / goal.kcal) + "%",
                      }}
                    />
                  </div>
                  <div className="calLeft">
                    {ready
                      ? (remaining >= 0 ? "Осталось " : "Сверх цели ") +
                        format(Math.abs(remaining), 0) +
                        " ккал"
                      : "Загружаю дневник…"}
                  </div>
                </div>
              </div>
              <div className="panel macroCard">
                <div className="sectionHead">
                  <h2>Баланс БЖУ</h2>
                  <button
                    className="iconBtn"
                    disabled={!ready}
                    onClick={() => setPanel({ kind: "settings" })}
                    aria-label="Изменить цели"
                  >
                    <SlidersHorizontal size={17} />
                  </button>
                </div>
                {macros.map(([k, l, cl]) => (
                  <div className={"macro " + cl} key={k}>
                    <div>
                      <strong>
                        <i />
                        {l}
                      </strong>
                      <span>
                        <b>{ready ? format(total[k]) : "—"}</b> /{" "}
                        {format(goal[k])} г
                      </span>
                    </div>
                    <div
                      className="bar"
                      title={
                        "Осталось " +
                        format(Math.max(0, goal[k] - total[k])) +
                        " г"
                      }
                    >
                      <i
                        style={{
                          width:
                            Math.min(100, (100 * total[k]) / goal[k]) + "%",
                        }}
                      />
                    </div>
                    <small>
                      {total[k] > goal[k] ? "Сверх цели " : "Осталось "}
                      {ready ? format(Math.abs(goal[k] - total[k])) : "—"} г
                    </small>
                  </div>
                ))}
              </div>
            </section>
            <div className="lowerGrid">
              <section className="meals">
                <div className="sectionTitle">
                  <h2>Приёмы пищи</h2>
                  <span>
                    {ready ? format(entries.length, 0) : "—"}{" "}
                    {entries.length % 10 === 1 && entries.length % 100 !== 11
                      ? "запись"
                      : [2, 3, 4].includes(entries.length % 10) &&
                          ![12, 13, 14].includes(entries.length % 100)
                        ? "записи"
                        : "записей"}
                  </span>
                </div>
                {mealNames.map((meal, i) => {
                  const list = entries.filter((r) => r.value.meal === meal);
                  const Icon = icons[i];
                  return (
                    <article className="meal panel" key={meal}>
                      <div className="mealHead">
                        <div className={"mealIcon m" + i}>
                          <Icon size={23} />
                        </div>
                        <div className="mealName">
                          <h3>{meal}</h3>
                          <small>
                            {list.length
                              ? format(
                                  sum(
                                    list.map((r) =>
                                      portion(r.value.food, r.value.amount),
                                    ),
                                  ).kcal,
                                  0,
                                ) + " ккал"
                              : "Пока пусто"}
                          </small>
                        </div>
                        <button
                          aria-label={"Добавить еду · " + meal}
                          className="smallPlus"
                          disabled={!ready}
                          onClick={() => setPanel({ kind: "pick", meal })}
                        >
                          <Plus size={19} />
                        </button>
                      </div>
                      {!!list.length && (
                        <div className="entryList">
                          {list.map((e) => (
                            <div className="entryItem" key={e.id}>
                              <button
                                className="entry"
                                onClick={() =>
                                  setPanel({
                                    kind: "portion",
                                    entry: e,
                                    food: e.value.food,
                                    meal,
                                  })
                                }
                              >
                                <span>
                                  <b>{e.value.food.name}</b>
                                  <small>
                                    {format(e.value.amount)} {e.value.food.unit}
                                    {e.value.food.brand
                                      ? " · " + e.value.food.brand
                                      : ""}
                                  </small>
                                </span>
                                <span>
                                  {format(
                                    portion(e.value.food, e.value.amount).kcal,
                                    0,
                                  )}{" "}
                                  ккал <Pencil size={13} />
                                </span>
                              </button>
                              {e.value.food.source === "perek.us" && (
                                <Source food={e.value.food} />
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>
              <aside>
                <section className="panel weekPanel">
                  <div className="sectionHead">
                    <h2>Календарь</h2>
                    <div className="weekButtons">
                      <button
                        className="iconBtn"
                        disabled={!day}
                        aria-label="Предыдущая неделя"
                        onClick={() => changeDay(dayOffset(day, -7))}
                      >
                        <ChevronLeft size={17} />
                      </button>
                      <button
                        className="iconBtn"
                        disabled={!day}
                        aria-label="Следующая неделя"
                        onClick={() => changeDay(dayOffset(day, 7))}
                      >
                        <ChevronRight size={17} />
                      </button>
                    </div>
                  </div>
                  <div className="week">
                    {day &&
                      weekOf(day).map((d) => (
                        <button
                          key={d}
                          className={day === d ? "current" : ""}
                          aria-label={dateLabel(d, { dateStyle: "full" })}
                          aria-pressed={day === d}
                          onClick={() => changeDay(d)}
                        >
                          <small>{dateLabel(d, { weekday: "short" })}</small>
                          <b>{+d.slice(-2)}</b>
                          <i
                            className={data.days.includes(d) ? "hasEntry" : ""}
                          />
                        </button>
                      ))}
                  </div>
                  <div className="dateFoot">
                    <label className="datePicker">
                      <CalendarDays size={15} />
                      {day
                        ? dateLabel(day, {
                            month: "long",
                            year: "numeric",
                          }).replace(" г.", "")
                        : "Дата"}
                      <input
                        ref={dateInput}
                        aria-label="Выбрать дату"
                        type="date"
                        value={day}
                        onChange={(e) => changeDay(e.target.value)}
                        onClick={(e) => {
                          try {
                            e.currentTarget.showPicker();
                          } catch {}
                        }}
                      />
                    </label>
                    <button
                      className="textBtn"
                      disabled={day === today}
                      onClick={() => changeDay(today)}
                    >
                      Сегодня
                    </button>
                  </div>
                </section>
                <section className="panel quickPanel">
                  <div className="sectionHead">
                    <h2>
                      {personal.length ? "Недавние продукты" : "Быстрый выбор"}
                    </h2>
                    <button
                      aria-label="Открыть каталог продуктов"
                      className="iconBtn"
                      onClick={() => go("foods")}
                    >
                      <Search size={17} />
                    </button>
                  </div>
                  {quick.map((f, i) => {
                    const Icon = [Drumstick, Wheat, Beef][i];
                    return (
                      <button
                        className="quick"
                        key={f.id}
                        disabled={!ready}
                        onClick={() => pick(f)}
                      >
                        <span className="quickIcon">
                          {personal.length ? (
                            <Utensils size={18} />
                          ) : (
                            <Icon size={18} />
                          )}
                        </span>
                        <span>
                          <b>{f.name}</b>
                          <small>{f.brand || f.source}</small>
                        </span>
                        <Plus size={16} />
                      </button>
                    );
                  })}
                </section>
              </aside>
            </div>
          </>
        ) : tab === "foods" ? (
          <section className="panel libraryPanel">
            <div className="pills">
              <button
                className={!mine ? "on" : ""}
                onClick={() => setMine(false)}
              >
                Все продукты
              </button>
              <button
                className={mine ? "on" : ""}
                onClick={() => setMine(true)}
              >
                Мои продукты ({data.foods.length})
              </button>
            </div>
            {ready ? (
              <Finder
                key={String(mine)}
                library={data}
                selected={selected}
                mineOnly={mine}
                browseAll
                onPick={pick}
                onManual={() => setPanel({ kind: "label" })}
                onEdit={(f) =>
                  setPanel({
                    kind: "label",
                    own: data.foods.find((r) => r.id === f.id),
                  })
                }
              />
            ) : (
              <p>Загрузка…</p>
            )}
            <div className="catalogInfo">
              <h3>Источники каталога</h3>
              <p>
                {count !== null
                  ? format(count, 0) + " карточек Open Food Facts"
                  : "Открытая подборка Open Food Facts"}{" "}
                в российской и русскоязычной подборке. Также доступны продукты
                российских производителей и базовые ингредиенты из USDA FoodData
                Central и Matvaretabellen. У USDA показатель общих углеводов включает клетчатку.
              </p>
              <p>
                <a
                  href="https://huggingface.co/datasets/openfoodfacts/product-database"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Food Facts
                </a>{" "}
                ·{" "}
                <a
                  href="https://opendatacommons.org/licenses/odbl/1-0/"
                  target="_blank"
                  rel="noreferrer"
                >
                  ODbL 1.0
                </a>{" "}
                ·{" "}
                <a href="/catalog/products.json" download>
                  Скачать подборку
                </a>
              </p>
              {!data.connected && (
                <button
                  className="textBtn"
                  disabled={!ready}
                  onClick={() => setPanel({ kind: "settings" })}
                >
                  Подключить perek.us
                </button>
              )}
            </div>
          </section>
        ) : (
          <section>
            {data.recipes.length ? (
              <div className="recipeGrid">
                {data.recipes.map((r) => {
                  const f = recipeProduct(r.id, r.value);
                  return (
                    <article className="panel recipeCard" key={r.id}>
                      <div className="sectionHead">
                        <span className="mealIcon m1">
                          <CookingPot size={23} />
                        </span>
                        <button
                          aria-label={"Изменить " + r.value.name}
                          className="iconBtn"
                          onClick={() =>
                            setPanel({ kind: "recipe", recipe: r })
                          }
                        >
                          <Pencil size={17} />
                        </button>
                      </div>
                      <h2>{f.name}</h2>
                      <p>
                        {format(f.kcal)} ккал на {basis(f)} · Выход{" "}
                        {format(r.value.yield)} {r.value.unit}
                      </p>
                      <button className="secondary" onClick={() => pick(f)}>
                        <Plus size={16} /> В дневник
                      </button>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="panel emptyRecipes">
                <span className="emptyIcon">
                  <CookingPot size={32} />
                </span>
                <h2>Твой первый рецепт</h2>
                <p>
                  Добавь ингредиенты и укажи, сколько получилось граммов или
                  штук. Дневник рассчитает КБЖУ каждой порции.
                </p>
                <button
                  className="primary"
                  disabled={!ready}
                  onClick={() => setPanel({ kind: "recipe" })}
                >
                  <Plus size={17} /> Создать рецепт
                </button>
              </div>
            )}
          </section>
        )}
        <footer>
          <span className="footerBrand">Порция</span>
          <span>Личный дневник питания</span>
        </footer>
      </main>
      {panel && (
        <Modal
          title={
            panel.kind === "pick"
              ? "Добавить еду"
              : panel.kind === "portion"
                ? panel.entry
                  ? "Запись в дневнике"
                  : "Порция продукта"
                : panel.kind === "label"
                  ? panel.own
                    ? "Изменить продукт"
                    : "Продукт с этикетки"
                  : panel.kind === "recipe"
                    ? panel.recipe
                      ? "Изменить рецепт"
                      : "Новый рецепт"
                    : "Настройки дневника"
          }
          close={() => setPanel(null)}
          wide={panel.kind === "recipe"}
        >
          {panel.kind === "pick" && (
            <Finder
              library={data}
              selected={selected}
              recipes={recipes}
              onPick={(f) =>
                setPanel({ ...panel, kind: "portion", food: f, fromPick: true })
              }
              onManual={() =>
                setPanel({ ...panel, kind: "label", fromPick: true })
              }
            />
          )}
          {panel.kind === "portion" && panel.food && (
            <PortionForm
              key={panel.entry?.id ?? panel.food.id}
              food={panel.food}
              entry={panel.entry}
              day={day}
              meal={panel.meal ?? mealNow()}
              write={write}
              done={() => finish("Дневник обновлён")}
              back={
                panel.fromPick
                  ? () => setPanel({ kind: "pick", meal: panel.meal })
                  : undefined
              }
            />
          )}
          {panel.kind === "label" && (
            <LabelForm
              existing={panel.own}
              write={write}
              back={
                panel.fromPick
                  ? () => setPanel({ kind: "pick", meal: panel.meal })
                  : undefined
              }
              saved={(f) =>
                panel.fromPick
                  ? setPanel({ ...panel, kind: "portion", food: f })
                  : finish("Продукт сохранён")
              }
            />
          )}
          {panel.kind === "recipe" && (
            <RecipeForm
              existing={panel.recipe}
              library={data}
              selected={selected}
              write={write}
              done={() => finish("Рецепт сохранён")}
            />
          )}
          {panel.kind === "settings" && (
            <Settings
              library={data}
              write={write}
              refresh={refresh}
              done={() => finish("Цели сохранены")}
            />
          )}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
        </div>
      )}
    </>
  );
}
