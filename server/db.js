import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const customDbPath = process.env.DB_PATH;
const dbPath = customDbPath || path.join(path.resolve(process.cwd(), 'data'), 'growsphere.db');

if (dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function hasColumn(table, column) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  return cols.some((c) => c.name === column);
}

function tableExists(table) {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?")
    .get(table);
  return Boolean(row);
}

// Recreate legacy single-tenant empty tables if migrating from an older un-scoped schema
const scopedTables = [
  'departments',
  'transactions',
  'tasks',
  'team_members',
  'goals',
  'owners',
  'decisions',
  'pending_payments',
];

for (const table of scopedTables) {
  if (tableExists(table) && !hasColumn(table, 'user_id')) {
    const countRow = db.prepare(`SELECT COUNT(*) AS cnt FROM ${table}`).get();
    if ((countRow?.cnt || 0) === 0) {
      db.exec(`DROP TABLE ${table};`);
    }
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    business_name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    industry TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    gstin TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL UNIQUE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Founder',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    head_name TEXT DEFAULT '',
    monthly_budget REAL NOT NULL DEFAULT 0,
    description TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('revenue','expense')),
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    amount REAL NOT NULL,
    channel TEXT DEFAULT 'Direct',
    department TEXT DEFAULT 'Company Wide',
    payment_mode TEXT DEFAULT 'Bank Transfer',
    reference_no TEXT DEFAULT '',
    gst_rate REAL NOT NULL DEFAULT 0,
    gst_amount REAL NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    assignee TEXT NOT NULL,
    department TEXT DEFAULT 'General',
    priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low','medium','high')),
    status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','done')),
    due_date TEXT,
    estimated_hours REAL DEFAULT 2,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS team_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    department TEXT DEFAULT 'General',
    employment_type TEXT NOT NULL DEFAULT 'Full Time',
    monthly_salary REAL NOT NULL DEFAULT 0,
    joining_date TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Active',
    weekly_capacity_hours REAL NOT NULL DEFAULT 40,
    hours_logged REAL NOT NULL DEFAULT 0,
    training_hours REAL NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    metric_type TEXT NOT NULL,
    target_value REAL NOT NULL,
    current_value REAL NOT NULL DEFAULT 0,
    unit TEXT NOT NULL DEFAULT '₹',
    deadline TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS owners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Founder',
    capital_invested REAL NOT NULL DEFAULT 0,
    equity_pct REAL NOT NULL DEFAULT 0,
    monthly_draw REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','silent')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS decisions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Operations',
    proposed_by TEXT NOT NULL,
    expected_impact TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','done')),
    decision_date TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS pending_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    direction TEXT NOT NULL CHECK(direction IN ('receive','pay')),
    party_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Product Sales',
    department TEXT DEFAULT 'Company Wide',
    description TEXT NOT NULL,
    amount REAL NOT NULL,
    due_date TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_departments_user_name ON departments(user_id, LOWER(TRIM(name)));
  CREATE UNIQUE INDEX IF NOT EXISTS idx_team_user_name ON team_members(user_id, LOWER(TRIM(name)));
  CREATE UNIQUE INDEX IF NOT EXISTS idx_owners_user_name ON owners(user_id, LOWER(TRIM(name)));
  CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date);
  CREATE INDEX IF NOT EXISTS idx_transactions_user_dept ON transactions(user_id, department);
  CREATE INDEX IF NOT EXISTS idx_tasks_user_dept ON tasks(user_id, department);
  CREATE INDEX IF NOT EXISTS idx_team_user_dept ON team_members(user_id, department);
  CREATE INDEX IF NOT EXISTS idx_payments_user_status ON pending_payments(user_id, status);
`);

function ensureColumn(table, column, definition) {
  if (!hasColumn(table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

ensureColumn('users', 'phone', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'industry', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'city', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'gstin', "TEXT NOT NULL DEFAULT ''");

/**
 * Executes a callback inside an atomic SQLite transaction.
 */
export function withTransaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/**
 * Clears business records for a specific user (or all business tables when userId is omitted).
 */
export function clearAllData(userId = null) {
  withTransaction(() => {
    if (userId !== null && userId !== undefined) {
      for (const table of scopedTables) {
        db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
      }
      return;
    }

    db.exec(`
      DELETE FROM departments;
      DELETE FROM transactions;
      DELETE FROM tasks;
      DELETE FROM team_members;
      DELETE FROM goals;
      DELETE FROM owners;
      DELETE FROM decisions;
      DELETE FROM pending_payments;
      DELETE FROM sqlite_sequence WHERE name IN ('departments', 'transactions', 'tasks', 'team_members', 'goals', 'owners', 'decisions', 'pending_payments');
    `);
  });
}

/**
 * Deletes registered users and sessions (used in automated tests).
 */
export function clearAuthData() {
  withTransaction(() => {
    db.exec(`
      DELETE FROM sessions;
      DELETE FROM users;
      DELETE FROM sqlite_sequence WHERE name IN ('users');
    `);
  });
}
