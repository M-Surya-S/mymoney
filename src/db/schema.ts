import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
  type AnyMySqlColumn,
} from "drizzle-orm/mysql-core";

// Nominal uang: BIGINT rupiah tanpa desimal. mode "number" aman sampai
// Number.MAX_SAFE_INTEGER (~9 kuadriliun), jauh di atas kebutuhan.
// Tanggal transaksi: DATE dalam WITA, dibaca sebagai string "YYYY-MM-DD"
// supaya tidak bergeser karena konversi zona waktu.

export const ACCOUNT_TYPES = ["bank", "ewallet", "paylater", "cash"] as const;
export const CATEGORY_KINDS = ["income", "expense"] as const;
export const TRANSACTION_TYPES = ["income", "expense", "transfer", "adjustment"] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];
export type CategoryKind = (typeof CATEGORY_KINDS)[number];
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const accounts = mysqlTable(
  "accounts",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 50 }).notNull(),
    type: mysqlEnum("type", ACCOUNT_TYPES).notNull(),
    // Paylater memakai saldo awal negatif (utang).
    openingBalance: bigint("opening_balance", { mode: "number" }).notNull().default(0),
    openingDate: date("opening_date", { mode: "string" }).notNull(),
    sortOrder: int("sort_order").notNull().default(0),
    archivedAt: timestamp("archived_at"),
  },
  (t) => [uniqueIndex("accounts_name_unique").on(t.name)],
);

export const categories = mysqlTable(
  "categories",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 50 }).notNull(),
    kind: mysqlEnum("kind", CATEGORY_KINDS).notNull(),
    sortOrder: int("sort_order").notNull().default(0),
    archivedAt: timestamp("archived_at"),
    // Penanda pos sistem yang dicari aplikasi, terlepas dari namanya.
    // Contoh: "admin_fee" untuk pos Biaya admin. Pos biasa: NULL.
    slug: varchar("slug", { length: 30 }),
  },
  (t) => [
    uniqueIndex("categories_name_kind_unique").on(t.name, t.kind),
    uniqueIndex("categories_slug_unique").on(t.slug),
  ],
);

/** Pos sistem: tidak bisa diarsipkan atau dihapus. */
export const ADMIN_FEE_SLUG = "admin_fee";

export const transactions = mysqlTable(
  "transactions",
  {
    id: int("id").autoincrement().primaryKey(),
    date: date("date", { mode: "string" }).notNull(),
    type: mysqlEnum("type", TRANSACTION_TYPES).notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    // Foreign key ke akun/pos memakai RESTRICT (default): akun atau pos yang
    // sudah punya transaksi tidak bisa dihapus, hanya diarsipkan.
    accountId: int("account_id")
      .notNull()
      .references(() => accounts.id),
    toAccountId: int("to_account_id").references(() => accounts.id),
    categoryId: int("category_id").references(() => categories.id),
    note: varchar("note", { length: 255 }),
    // Biaya admin menunjuk ke transfer induknya. CASCADE: menghapus transfer
    // ikut menghapus biaya adminnya.
    parentId: int("parent_id").references((): AnyMySqlColumn => transactions.id, {
      onDelete: "cascade",
    }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [
    index("transactions_date_idx").on(t.date),
    index("transactions_account_date_idx").on(t.accountId, t.date),
    index("transactions_to_account_idx").on(t.toAccountId),
    index("transactions_category_idx").on(t.categoryId),
    index("transactions_parent_idx").on(t.parentId),
    // Aturan data dari PRD, dijaga juga oleh database (MySQL >= 8.0.16).
    check(
      "transactions_amount_valid",
      sql`(${t.type} = 'adjustment' AND ${t.amount} <> 0) OR (${t.type} <> 'adjustment' AND ${t.amount} > 0)`,
    ),
    check(
      "transactions_transfer_accounts",
      sql`(${t.type} = 'transfer' AND ${t.toAccountId} IS NOT NULL AND ${t.toAccountId} <> ${t.accountId}) OR (${t.type} <> 'transfer' AND ${t.toAccountId} IS NULL)`,
    ),
    check(
      "transactions_category_valid",
      sql`(${t.type} IN ('income', 'expense') AND ${t.categoryId} IS NOT NULL) OR (${t.type} IN ('transfer', 'adjustment') AND ${t.categoryId} IS NULL)`,
    ),
  ],
);

export const presets = mysqlTable(
  "presets",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 50 }).notNull(),
    categoryId: int("category_id")
      .notNull()
      .references(() => categories.id),
    accountId: int("account_id")
      .notNull()
      .references(() => accounts.id),
    amount: bigint("amount", { mode: "number" }),
    sortOrder: int("sort_order").notNull().default(0),
  },
  (t) => [
    uniqueIndex("presets_name_unique").on(t.name),
    check("presets_amount_valid", sql`${t.amount} IS NULL OR ${t.amount} > 0`),
  ],
);

export type Account = typeof accounts.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type Preset = typeof presets.$inferSelect;
