"use client";
import { useEffect, useRef, useState, useId } from "react";
import {
  X,
  ExternalLink,
  Search,
  Plus,
  Package,
  ChevronDown,
  LoaderCircle,
} from "lucide-react";
import { ScanBarcodePhoto } from "./barcode";
import { format, type Product, type Library } from "../model";

export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId(),
    closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const old = document.activeElement as HTMLElement;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = "";
      old?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={"modal" + (wide ? " wide" : "")}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        closeRef.current();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const b = ref.current!.getBoundingClientRect();
          if (
            e.clientX < b.left ||
            e.clientX > b.right ||
            e.clientY < b.top ||
            e.clientY > b.bottom
          )
            closeRef.current();
        }
      }}
    >
      <div className="modalHead">
        <h2 id={id}>{title}</h2>
        <button className="iconBtn" onClick={close} aria-label="Закрыть">
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export const basis = (p: Product) =>
  p.basisUnclear ? "100 г / мл" : p.unit === "шт" ? "1 шт." : "100 " + p.unit;
export function Source({ food }: { food: Product }) {
  return food.url ? (
    <a className="source" href={food.url} target="_blank" rel="noreferrer">
      {food.source === "perek.us" ? "Данные: perek.us" : food.source}
      <ExternalLink size={12} />
    </a>
  ) : (
    <span className="hint">{food.source}</span>
  );
}
export function NutrientStrip({
  values,
}: {
  values: { kcal: number; p: number; f: number; c: number };
}) {
  return (
    <div className="nutStrip">
      {(
        [
          ["Энергия", "kcal", "ккал"],
          ["Белки", "p", "г"],
          ["Жиры", "f", "г"],
          ["Углеводы", "c", "г"],
        ] as const
      ).map(([label, k, u]) => (
        <div key={k}>
          <small>{label}</small>
          <b>
            {format(values[k], k === "kcal" ? 0 : 1)} <i>{u}</i>
          </b>
        </div>
      ))}
    </div>
  );
}
export function NumberField({
  label,
  value,
  onChange,
  unit,
  min = 0,
  max = 100000,
  required = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit?: string;
  min?: number;
  max?: number;
  required?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <span className="numWrap">
        <input
          type="number"
          inputMode="decimal"
          step="any"
          min={min}
          max={max}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {unit && <span>{unit}</span>}
      </span>
    </label>
  );
}
export function SearchBox({
  q,
  setQ,
  placeholder = "Название, бренд или штрихкод",
}: {
  q: string;
  setQ: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="searchBox">
      <Search size={19} />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
    </label>
  );
}
type Raw = [string, string, string, number, number, number, number, string?];
type Indexed = { food: Product; text: string; name: string };
export const normalize = (s: string) =>
  s
    .toLocaleLowerCase("ru")
    .replaceAll("ё", "е")
    .replace(/[^a-zа-я0-9]+/g, " ")
    .trim();
let indexPromise: Promise<Indexed[]> | undefined;
function loadIndex() {
  return (indexPromise ??= fetch("/catalog/products.json")
    .then(async (r) => {
      if (!r.ok) throw Error();
      const rows: Raw[] = await r.json();
      return rows.map(([code, name, brand, kcal, p, f, c, unit]) => {
        const food: Product = {
          id: "off:" + code,
          name,
          brand,
          barcode: code,
          unit: unit === "мл" ? "мл" : "г",
          ...(unit === "?" ? { basisUnclear: true } : {}),
          kcal,
          p,
          f,
          c,
          url: "https://world.openfoodfacts.org/product/" + code,
          source: "Open Food Facts",
        };
        return {
          food,
          text: normalize(name + " " + brand),
          name: normalize(name),
        };
      });
    })
    .catch((e) => {
      indexPromise = undefined;
      throw e;
    }));
}
export async function request<T = unknown>(
  url: string,
  opts: RequestInit = {},
) {
  const r = await fetch(url, { cache: "no-store", ...opts });
  let data: unknown;
  try {
    data = await r.json();
  } catch {
    throw Error("Сервер не ответил. Проверь подключение.");
  }
  if (!r.ok) {
    const details = data as { error?: string; retryAfter?: number };
    throw Object.assign(
      Error(details?.error || "Не удалось сохранить изменения."),
      { status: r.status, retryAfter: details?.retryAfter },
    );
  }
  return data as T;
}
export function FoodRow({
  food,
  select,
  action,
}: {
  food: Product;
  select: () => void;
  action?: React.ReactNode;
}) {
  return (
    <div className="foodResult">
      <div className="foodRow">
        <button className="foodPick" onClick={select}>
          <span>
            <b>{food.name}</b>
            <small>
              {[food.brand, food.source].filter(Boolean).join(" · ")}
            </small>
          </span>
          <span className="foodEnergy">
            {format(food.kcal, 0)} ккал<small>на {basis(food)}</small>
          </span>
        </button>
        {action ?? (
          <button
            className="smallPlus"
            onClick={select}
            aria-label={"Выбрать " + food.name}
          >
            <Plus size={17} />
          </button>
        )}
      </div>
      {food.source === "perek.us" && <Source food={food} />}
    </div>
  );
}
export function Finder({
  library,
  selected,
  onPick,
  onManual,
  onEdit,
  recipes = [],
  initialQ = "",
  mineOnly = false,
  browseAll = false,
}: {
  library: Library;
  selected: Product[];
  onPick: (food: Product) => void;
  onManual: () => void;
  onEdit?: (food: Product) => void;
  recipes?: Product[];
  initialQ?: string;
  mineOnly?: boolean;
  browseAll?: boolean;
}) {
  const [q, setQ] = useState(initialQ),
    [index, setIndex] = useState<Indexed[] | null>(null),
    [err, setErr] = useState(""),
    [retry, setRetry] = useState(0),
    [limit, setLimit] = useState(browseAll ? 32 : 8);
  const [uncertain, setUncertain] = useState<Product | null>(null);
  function choose(food: Product) {
    if (food.basisUnclear) setUncertain(food);
    else onPick(food);
  }
  const [online, setOnline] = useState<Product[] | null>(null),
    [onlineErr, setOnlineErr] = useState(""),
    [waiting, setWaiting] = useState(false);
  const alive = useRef(0),
    cooldown = useRef(0);
  const term = normalize(q),
    needsIndex = !mineOnly && (browseAll || term.length >= 2);
  useEffect(() => {
    if (!needsIndex || index) return;
    let active = true;
    setErr("");
    loadIndex()
      .then((x) => active && setIndex(x))
      .catch(() => active && setErr("Не удалось загрузить каталог."));
    return () => {
      active = false;
    };
  }, [needsIndex, index, retry]);
  useEffect(() => {
    alive.current++;
    setOnline(null);
    setOnlineErr("");
    setWaiting(false);
    setLimit(q || browseAll ? 32 : 8);
    return () => {
      alive.current++;
    };
  }, [q, browseAll]);
  async function fetchOnline() {
    if (waiting) return;
    if (Date.now() < cooldown.current) {
      setOnlineErr("Лимит perek.us ещё не обновился. Попробуй позже.");
      return;
    }
    const n = alive.current;
    setWaiting(true);
    setOnlineErr("");
    try {
      const data = await request<{ foods: Product[] }>(
        "/api/perek?q=" + encodeURIComponent(q),
      );
      if (n === alive.current) setOnline(data.foods);
    } catch (e: any) {
      if (e.retryAfter) cooldown.current = Date.now() + 1000 * e.retryAfter;
      if (n === alive.current) setOnlineErr(e.message);
    } finally {
      if (n === alive.current) setWaiting(false);
    }
  }
  const local = library.foods.map((x) => x.value);
  const base = mineOnly ? local : [...local, ...recipes, ...selected];
  const bits = term.split(" ").filter(Boolean),
    code = /^\d{4,15}$/.test(term);
  const match = (f: Product, t: string) =>
    !term ||
    (code ? f.barcode === term : bits.every((word) => t.includes(word)));
  const filtered = base.filter((f) =>
    match(f, normalize(f.name + " " + f.brand)),
  );
  function rank(x: Indexed) {
    if (x.name === term) return 0;
    if (x.name.startsWith(term + " ")) return 1;
    if (x.name.startsWith(term)) return 2;
    if (x.name.includes(" " + term + " ") || x.name.endsWith(" " + term))
      return 3;
    return 4;
  }
  const matches =
    needsIndex && index
      ? term
        ? index
            .filter((x) => match(x.food, x.text))
            .sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length)
        : index
      : [];
  const found = matches.map((x) => x.food);
  const knownCodes = new Set(filtered.map((f) => f.barcode).filter(Boolean));
  const results = [
      ...filtered,
      ...found.filter((f) => !knownCodes.has(f.barcode)),
    ],
    shown = results.slice(0, limit);
  if (uncertain)
    return (
      <div className="basisCheck">
        <h3>{uncertain.name}</h3>
        <p>
          На какую порцию указаны значения на упаковке? В карточке не уточнена
          единица измерения.
        </p>
        <NutrientStrip values={uncertain} />
        <Source food={uncertain} />
        <div className="basisActions">
          {(["г", "мл"] as const).map((unit) => (
            <button
              className="secondary"
              key={unit}
              onClick={() => {
                const food = { ...uncertain, unit };
                delete food.basisUnclear;
                setUncertain(null);
                onPick(food);
              }}
            >
              На 100 {unit}
            </button>
          ))}
        </div>
        <button className="textBtn" onClick={() => setUncertain(null)}>
          Назад к поиску
        </button>
      </div>
    );
  return (
    <div className="finder">
      <SearchBox q={q} setQ={setQ} />
      <div className="finderTools">
        <ScanBarcodePhoto found={setQ} />{" "}
        <button className="manualLink" onClick={onManual}>
          <Plus size={16} /> Продукт с этикетки
        </button>{" "}
      </div>
      {browseAll && (index || mineOnly) && (
        <p className="foundCount">
          {term ? "Найдено" : "В каталоге"} · {format(results.length, 0)}
        </p>
      )}
      {shown.length > 0 && (
        <div className="resultList">
          {shown.map((f) => (
            <FoodRow
              key={f.id}
              food={f}
              select={() => choose(f)}
              action={
                onEdit && local.some((i) => i.id === f.id) ? (
                  <button className="textBtn" onClick={() => onEdit(f)}>
                    Изменить
                  </button>
                ) : undefined
              }
            />
          ))}
        </div>
      )}
      {err && needsIndex && (
        <p className="formError">
          {err}{" "}
          <button className="textBtn" onClick={() => setRetry((v) => v + 1)}>
            Повторить
          </button>
        </p>
      )}
      {needsIndex && !index && !err && (
        <p className="hint">
          <LoaderCircle size={15} className="spin" /> Загружаю каталог…
        </p>
      )}
      {!results.length && (!needsIndex || index) && (
        <div className="miniEmpty">
          <Package size={23} />
          <p>
            {q
              ? "Совпадений не нашлось"
              : mineOnly
                ? "Здесь появятся твои продукты с этикеток"
                : "Начни с названия или штрихкода"}
          </p>
        </div>
      )}
      {results.length > limit && (
        <button className="textBtn" onClick={() => setLimit((n) => n + 50)}>
          Показать ещё <ChevronDown size={15} />
        </button>
      )}
      {!mineOnly && library.connected && q.trim().length >= 2 && (
        <div className="externalSearch">
          <button
            className="secondary"
            onClick={fetchOnline}
            disabled={waiting}
          >
            {waiting ? "Ищу…" : "Искать также в perek.us"}
          </button>
          {onlineErr && <p className="formError">{onlineErr}</p>}
          {online &&
            (!online.length ? (
              <p className="hint">В perek.us совпадений нет.</p>
            ) : (
              online.map((f) => (
                <FoodRow key={f.id} food={f} select={() => choose(f)} />
              ))
            ))}
        </div>
      )}
    </div>
  );
}
