import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  foreignKey,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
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

/**
 * Id user. Nilainya angka biasa, tetapi TypeScript menolak angka lain (id akun,
 * id dari URL) dipakai sebagai UserId. Teknik ini disebut "branded type".
 */
export type UserId = number & { readonly __brand: "UserId" };

export const users = mysqlTable(
  "users",
  {
    id: int("id").autoincrement().primaryKey().$type<UserId>(),
    username: varchar("username", { length: 50 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }),
    // Terisi hanya untuk user demo. NULL berarti user tetap.
    demoExpiresAt: timestamp("demo_expires_at"),
  },
  (t) => [
    uniqueIndex("users_username_unique").on(t.username),
    // User demo tidak punya password, jadi tidak bisa masuk lewat form login.
    check("users_demo_no_password", sql`${t.demoExpiresAt} IS NULL OR ${t.passwordHash} IS NULL`),
  ],
);

/** Kolom user_id: setiap baris data dimiliki satu user. */
const ownerId = () =>
  int("user_id")
    .$type<UserId>()
    .notNull()
    .references(() => users.id);

// Foreign key antar data memakai pasangan (user_id, id), bukan id saja. Jadi
// database menolak, misalnya, transaksi yang memakai akun milik user lain.
// MySQL mewajibkan kolom tujuannya unik, karena itu ada unique (user_id, id)
// walaupun id sendiri sudah unik.

export const accounts = mysqlTable(
  "accounts",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: ownerId(),
    name: varchar("name", { length: 50 }).notNull(),
    type: mysqlEnum("type", ACCOUNT_TYPES).notNull(),
    // Paylater memakai saldo awal negatif (utang).
    openingBalance: bigint("opening_balance", { mode: "number" }).notNull().default(0),
    openingDate: date("opening_date", { mode: "string" }).notNull(),
    sortOrder: int("sort_order").notNull().default(0),
    archivedAt: timestamp("archived_at"),
  },
  (t) => [
    uniqueIndex("accounts_user_id_name_unique").on(t.userId, t.name),
    uniqueIndex("accounts_user_id_id_unique").on(t.userId, t.id),
  ],
);

export const categories = mysqlTable(
  "categories",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: ownerId(),
    name: varchar("name", { length: 50 }).notNull(),
    kind: mysqlEnum("kind", CATEGORY_KINDS).notNull(),
    sortOrder: int("sort_order").notNull().default(0),
    archivedAt: timestamp("archived_at"),
    // Penanda pos sistem yang dicari aplikasi, terlepas dari namanya.
    // Contoh: "admin_fee" untuk pos Biaya admin. Pos biasa: NULL.
    slug: varchar("slug", { length: 30 }),
  },
  (t) => [
    uniqueIndex("categories_user_id_name_kind_unique").on(t.userId, t.name, t.kind),
    uniqueIndex("categories_user_id_slug_unique").on(t.userId, t.slug),
    uniqueIndex("categories_user_id_id_unique").on(t.userId, t.id),
  ],
);

/** Pos sistem: tidak bisa diarsipkan atau dihapus. */
export const ADMIN_FEE_SLUG = "admin_fee";

export const transactions = mysqlTable(
  "transactions",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: ownerId(),
    date: date("date", { mode: "string" }).notNull(),
    type: mysqlEnum("type", TRANSACTION_TYPES).notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    accountId: int("account_id").notNull(),
    toAccountId: int("to_account_id"),
    categoryId: int("category_id"),
    note: varchar("note", { length: 255 }),
    // Biaya admin menunjuk ke transfer induknya.
    parentId: int("parent_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (t) => [
    uniqueIndex("transactions_user_id_id_unique").on(t.userId, t.id),
    index("transactions_user_date_idx").on(t.userId, t.date),
    index("transactions_user_account_date_idx").on(t.userId, t.accountId, t.date),
    index("transactions_user_to_account_idx").on(t.userId, t.toAccountId),
    index("transactions_user_category_idx").on(t.userId, t.categoryId),
    index("transactions_user_parent_idx").on(t.userId, t.parentId),
    // Foreign key ke akun/pos memakai RESTRICT (default): akun atau pos yang
    // sudah punya transaksi tidak bisa dihapus, hanya diarsipkan.
    foreignKey({
      name: "transactions_account_fk",
      columns: [t.userId, t.accountId],
      foreignColumns: [accounts.userId, accounts.id],
    }),
    foreignKey({
      name: "transactions_to_account_fk",
      columns: [t.userId, t.toAccountId],
      foreignColumns: [accounts.userId, accounts.id],
    }),
    foreignKey({
      name: "transactions_category_fk",
      columns: [t.userId, t.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }),
    // CASCADE: menghapus transfer ikut menghapus biaya adminnya.
    foreignKey({
      name: "transactions_parent_fk",
      columns: [t.userId, t.parentId],
      foreignColumns: [t.userId, t.id],
    }).onDelete("cascade"),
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
    userId: ownerId(),
    name: varchar("name", { length: 50 }).notNull(),
    categoryId: int("category_id").notNull(),
    accountId: int("account_id").notNull(),
    amount: bigint("amount", { mode: "number" }),
    sortOrder: int("sort_order").notNull().default(0),
  },
  (t) => [
    uniqueIndex("presets_user_id_name_unique").on(t.userId, t.name),
    foreignKey({
      name: "presets_category_fk",
      columns: [t.userId, t.categoryId],
      foreignColumns: [categories.userId, categories.id],
    }),
    foreignKey({
      name: "presets_account_fk",
      columns: [t.userId, t.accountId],
      foreignColumns: [accounts.userId, accounts.id],
    }),
    check("presets_amount_valid", sql`${t.amount} IS NULL OR ${t.amount} > 0`),
  ],
);

export type Account = typeof accounts.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type Preset = typeof presets.$inferSelect;
