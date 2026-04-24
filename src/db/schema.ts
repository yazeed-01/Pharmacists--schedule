export const SCHEMA_VERSION = 1;

export const CREATE_EMPLOYEES_TABLE = `
CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  nameAr TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('primary', 'assistant')),
  targetMonthlyHours REAL NOT NULL DEFAULT 176,
  isLocked INTEGER NOT NULL DEFAULT 0
);`;

export const CREATE_SCHEDULES_TABLE = `
CREATE TABLE IF NOT EXISTS schedules (
  id TEXT PRIMARY KEY,
  month INTEGER NOT NULL,
  year INTEGER NOT NULL,
  targetMonthlyHours REAL NOT NULL,
  approved INTEGER NOT NULL DEFAULT 0
);`;

export const CREATE_SCHEDULE_DAYS_TABLE = `
CREATE TABLE IF NOT EXISTS schedule_days (
  id TEXT PRIMARY KEY,
  scheduleId TEXT NOT NULL,
  date TEXT NOT NULL,
  dayType TEXT NOT NULL CHECK(dayType IN ('sunday_thu', 'friday', 'saturday')),
  FOREIGN KEY (scheduleId) REFERENCES schedules(id) ON DELETE CASCADE
);`;

export const CREATE_SHIFT_SLOTS_TABLE = `
CREATE TABLE IF NOT EXISTS shift_slots (
  id TEXT PRIMARY KEY,
  scheduleDayId TEXT NOT NULL,
  shiftId TEXT NOT NULL CHECK(shiftId IN ('A', 'BC')),
  dayType TEXT NOT NULL,
  startTime TEXT NOT NULL,
  endTime TEXT NOT NULL,
  requiredRole TEXT NOT NULL CHECK(requiredRole IN ('primary', 'assistant', 'any')),
  requiredCount INTEGER NOT NULL,
  hours REAL NOT NULL,
  assignedEmployees TEXT NOT NULL DEFAULT '[]',
  slotIndex INTEGER NOT NULL,
  FOREIGN KEY (scheduleDayId) REFERENCES schedule_days(id) ON DELETE CASCADE
);`;

export const CREATE_SWAP_REQUESTS_TABLE = `
CREATE TABLE IF NOT EXISTS swap_requests (
  id TEXT PRIMARY KEY,
  scheduleId TEXT NOT NULL,
  date TEXT NOT NULL,
  shiftId TEXT NOT NULL CHECK(shiftId IN ('A', 'BC')),
  slotIndex INTEGER NOT NULL,
  originalEmployeeId TEXT NOT NULL,
  substituteEmployeeId TEXT NOT NULL,
  substituteDate TEXT NOT NULL DEFAULT '',
  substituteShiftId TEXT NOT NULL DEFAULT 'A',
  substituteSlotIndex INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK(status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED')) DEFAULT 'PENDING',
  createdAt TEXT NOT NULL,
  FOREIGN KEY (scheduleId) REFERENCES schedules(id) ON DELETE CASCADE
);`;

export const CREATE_AVOID_PAIRS_TABLE = `
CREATE TABLE IF NOT EXISTS avoid_pairs (
  id TEXT PRIMARY KEY,
  empA TEXT NOT NULL,
  empB TEXT NOT NULL
);`;

export const ALL_CREATE_STATEMENTS = [
  CREATE_EMPLOYEES_TABLE,
  CREATE_SCHEDULES_TABLE,
  CREATE_SCHEDULE_DAYS_TABLE,
  CREATE_SHIFT_SLOTS_TABLE,
  CREATE_SWAP_REQUESTS_TABLE,
  CREATE_AVOID_PAIRS_TABLE,
];