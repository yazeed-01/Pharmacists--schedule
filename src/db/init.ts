import { SQLiteDatabase } from 'expo-sqlite';
import { ALL_CREATE_STATEMENTS, SCHEMA_VERSION } from './schema';
import { ALL_EMPLOYEES } from '../constants/employees';

let dbInstance: SQLiteDatabase | null = null;

export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  dbInstance = db;
  db.execSync('PRAGMA journal_mode = WAL;');

  for (const stmt of ALL_CREATE_STATEMENTS) {
    db.execSync(stmt);
  }

  // Migration: recreate shift_slots if it has the old CHECK constraint (no 'any' role)
  const slotDdl = db.getFirstSync(
    "SELECT sql FROM sqlite_master WHERE type='table' AND name='shift_slots';"
  ) as { sql: string } | null;
  if (slotDdl && !slotDdl.sql.includes("'any'")) {
    db.execSync('PRAGMA foreign_keys = OFF;');
    db.execSync('DROP TABLE IF EXISTS shift_slots;');
    db.execSync('DROP TABLE IF EXISTS schedule_days;');
    db.execSync('DROP TABLE IF EXISTS schedules;');
    for (const stmt of ALL_CREATE_STATEMENTS) db.execSync(stmt);
    db.execSync('PRAGMA foreign_keys = ON;');
  }

  // Migration: add bilateral swap columns if missing (safe to run multiple times)
  const swapCols = db.getAllSync('PRAGMA table_info(swap_requests);') as { name: string }[];
  const colNames = swapCols.map(c => c.name);
  if (!colNames.includes('substituteDate')) {
    db.execSync("ALTER TABLE swap_requests ADD COLUMN substituteDate TEXT NOT NULL DEFAULT '';");
  }
  if (!colNames.includes('substituteShiftId')) {
    db.execSync("ALTER TABLE swap_requests ADD COLUMN substituteShiftId TEXT NOT NULL DEFAULT 'A';");
  }
  if (!colNames.includes('substituteSlotIndex')) {
    db.execSync('ALTER TABLE swap_requests ADD COLUMN substituteSlotIndex INTEGER NOT NULL DEFAULT 0;');
  }

  const existingCount = db.getFirstSync('SELECT COUNT(*) as cnt FROM employees;') as { cnt: number } | null;
  if (!existingCount || existingCount.cnt === 0) {
    for (const emp of ALL_EMPLOYEES) {
      db.runSync(
        'INSERT OR IGNORE INTO employees (id, name, nameAr, role, targetMonthlyHours, isLocked) VALUES (?, ?, ?, ?, ?, ?);',
        [emp.id, emp.name, emp.nameAr, emp.role, emp.targetMonthlyHours, emp.isLocked ? 1 : 0]
      );
    }
  }
}

export function getDb(): SQLiteDatabase {
  if (!dbInstance) throw new Error('Database not initialized. Call initDatabase first.');
  return dbInstance;
}