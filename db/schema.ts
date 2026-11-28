import {
  sqliteTable,
  text,
  integer,
  primaryKey,
  index,
} from "drizzle-orm/sqlite-core";

export const records = sqliteTable(
  "records",
  {
    owner: text().notNull(),
    id: text().notNull(),
    kind: text().notNull(),
    day: text().notNull(),
    value: text().notNull(),
    rev: integer().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.owner, t.id] }),
    index("owner_kind_day").on(t.owner, t.kind, t.day),
  ],
);

export const catalogKeys = sqliteTable("catalog_keys", {
  owner: text().primaryKey(),
  ciphertext: text().notNull(),
});
