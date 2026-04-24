import { getDb } from '../init';
import { SwapRequest, SwapStatus, ShiftId } from '../../types';

function generateId(): string {
  return Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
}

export function createSwapRequest(
  scheduleId: string,
  date: string,
  shiftId: ShiftId,
  slotIndex: number,
  originalEmployeeId: string,
  substituteEmployeeId: string,
  substituteDate: string,
  substituteShiftId: ShiftId,
  substituteSlotIndex: number
): SwapRequest {
  const db = getDb();
  const id = generateId();
  const now = new Date().toISOString();
  db.runSync(
    `INSERT INTO swap_requests
     (id, scheduleId, date, shiftId, slotIndex, originalEmployeeId, substituteEmployeeId,
      substituteDate, substituteShiftId, substituteSlotIndex, status, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?);`,
    [id, scheduleId, date, shiftId, slotIndex, originalEmployeeId, substituteEmployeeId,
     substituteDate, substituteShiftId, substituteSlotIndex, now]
  );
  return {
    id, scheduleId, date, shiftId, slotIndex,
    originalEmployeeId, substituteEmployeeId,
    substituteDate, substituteShiftId, substituteSlotIndex,
    status: 'PENDING', createdAt: now,
  };
}

export function updateSwapStatus(id: string, status: SwapStatus): void {
  const db = getDb();
  db.runSync('UPDATE swap_requests SET status = ? WHERE id = ?;', [status, id]);
}

function rowToSwap(row: any): SwapRequest {
  return {
    id: row.id,
    scheduleId: row.scheduleId,
    date: row.date,
    shiftId: row.shiftId,
    slotIndex: row.slotIndex,
    originalEmployeeId: row.originalEmployeeId,
    substituteEmployeeId: row.substituteEmployeeId,
    substituteDate: row.substituteDate ?? '',
    substituteShiftId: (row.substituteShiftId ?? 'A') as ShiftId,
    substituteSlotIndex: row.substituteSlotIndex ?? 0,
    status: row.status,
    createdAt: row.createdAt,
  };
}

export function getPendingSwapRequests(substituteEmployeeId: string): SwapRequest[] {
  const db = getDb();
  const rows = db.getAllSync(
    "SELECT * FROM swap_requests WHERE substituteEmployeeId = ? AND status = 'PENDING' ORDER BY createdAt DESC;",
    [substituteEmployeeId]
  ) as any[];
  return rows.map(rowToSwap);
}

export function getAllSwapRequests(scheduleId: string): SwapRequest[] {
  const db = getDb();
  const rows = db.getAllSync(
    'SELECT * FROM swap_requests WHERE scheduleId = ? ORDER BY createdAt DESC;',
    [scheduleId]
  ) as any[];
  return rows.map(rowToSwap);
}

export function getSwapRequestById(id: string): SwapRequest | null {
  const db = getDb();
  const row = db.getFirstSync('SELECT * FROM swap_requests WHERE id = ?;', [id]) as any;
  if (!row) return null;
  return rowToSwap(row);
}
