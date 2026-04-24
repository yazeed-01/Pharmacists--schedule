import { getDb } from '../init';
import { ScheduleMonth, ScheduleDay, ShiftContainer, ShiftSlot } from '../../types';

function generateId(): string {
  return Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
}

export function insertSchedule(schedule: ScheduleMonth): void {
  const db = getDb();
  db.runSync(
    'INSERT OR REPLACE INTO schedules (id, month, year, targetMonthlyHours, approved) VALUES (?, ?, ?, ?, ?);',
    [schedule.id, schedule.month, schedule.year, schedule.targetMonthlyHours, schedule.approved ? 1 : 0]
  );

  let dayOrder = 0;
  for (const day of schedule.days) {
    const dayId = `${schedule.id}_${day.date}`;
    db.runSync(
      'INSERT OR REPLACE INTO schedule_days (id, scheduleId, date, dayType) VALUES (?, ?, ?, ?);',
      [dayId, schedule.id, day.date, day.dayType]
    );

    for (const shift of day.shifts) {
      for (let i = 0; i < shift.slots.length; i++) {
        const slot = shift.slots[i];
        const slotId = `${dayId}_${shift.shiftId}_${i}`;
        db.runSync(
          `INSERT OR REPLACE INTO shift_slots 
           (id, scheduleDayId, shiftId, dayType, startTime, endTime, requiredRole, requiredCount, hours, assignedEmployees, slotIndex) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            slotId, dayId, shift.shiftId, shift.dayType,
            slot.startTime, slot.endTime, slot.requiredRole,
            slot.requiredCount, slot.hours,
            JSON.stringify(slot.assignedEmployees), i,
          ]
        );
      }
    }
    dayOrder++;
  }
}

export function getSchedule(id: string): ScheduleMonth | null {
  const db = getDb();
  const schedRow = db.getFirstSync(
    'SELECT * FROM schedules WHERE id = ?;', [id]
  ) as any;

  if (!schedRow) return null;

  const days = getScheduleDays(id);
  return {
    id: schedRow.id,
    month: schedRow.month,
    year: schedRow.year,
    targetMonthlyHours: schedRow.targetMonthlyHours,
    approved: schedRow.approved === 1,
    days,
  };
}

function getScheduleDays(scheduleId: string): ScheduleDay[] {
  const db = getDb();
  const dayRows = db.getAllSync(
    'SELECT * FROM schedule_days WHERE scheduleId = ? ORDER BY date ASC;', [scheduleId]
  ) as any[];

  return dayRows.map(dayRow => {
    const shifts = getShiftsForDay(dayRow.id);
    return {
      date: dayRow.date,
      dayType: dayRow.dayType,
      shifts,
    };
  });
}

function getShiftsForDay(scheduleDayId: string): ShiftContainer[] {
  const db = getDb();
  const slotRows = db.getAllSync(
    'SELECT * FROM shift_slots WHERE scheduleDayId = ? ORDER BY shiftId, slotIndex;', [scheduleDayId]
  ) as any[];

  const shiftMap = new Map<string, ShiftSlot[]>();
  for (const row of slotRows) {
    const key = row.shiftId;
    if (!shiftMap.has(key)) shiftMap.set(key, []);
    shiftMap.get(key)!.push({
      startTime: row.startTime,
      endTime: row.endTime,
      requiredRole: row.requiredRole,
      requiredCount: row.requiredCount,
      assignedEmployees: JSON.parse(row.assignedEmployees),
      hours: row.hours,
    });
  }

  const result: ShiftContainer[] = [];
  for (const [shiftId, slots] of shiftMap) {
    result.push({
      shiftId: shiftId as 'A' | 'BC',
      dayType: slotRows[0].dayType,
      slots,
    });
  }
  return result.sort((a, b) => (a.shiftId === 'A' ? -1 : 1));
}

export function getLatestSchedule(month: number, year: number): ScheduleMonth | null {
  const db = getDb();
  const row = db.getFirstSync(
    'SELECT id FROM schedules WHERE month = ? AND year = ? ORDER BY rowid DESC LIMIT 1;',
    [month, year]
  ) as any;
  if (!row) return null;
  return getSchedule(row.id);
}

export function getLatestApprovedSchedule(): ScheduleMonth | null {
  const db = getDb();
  // Prefer approved schedules; fall back to latest unapproved
  const approvedRow = db.getFirstSync(
    'SELECT id FROM schedules WHERE approved = 1 ORDER BY year DESC, month DESC, rowid DESC LIMIT 1;'
  ) as any;
  if (approvedRow) return getSchedule(approvedRow.id);

  const latestRow = db.getFirstSync(
    'SELECT id FROM schedules ORDER BY year DESC, month DESC, rowid DESC LIMIT 1;'
  ) as any;
  if (latestRow) return getSchedule(latestRow.id);

  return null;
}

export function approveSchedule(id: string): void {
  const db = getDb();
  db.runSync('UPDATE schedules SET approved = 1 WHERE id = ?;', [id]);
}

export function deleteSchedule(id: string): void {
  const db = getDb();

  const dayRows = db.getAllSync(
    'SELECT id FROM schedule_days WHERE scheduleId = ?;', [id]
  ) as any[];
  for (const dayRow of dayRows) {
    db.runSync('DELETE FROM shift_slots WHERE scheduleDayId = ?;', [dayRow.id]);
  }

  db.runSync('DELETE FROM schedule_days WHERE scheduleId = ?;', [id]);
  db.runSync('DELETE FROM schedules WHERE id = ?;', [id]);
}

export function updateSlotAssignment(scheduleId: string, date: string, shiftId: string, slotIndex: number, assignedEmployees: string[]): void {
  const db = getDb();
  const dayId = `${scheduleId}_${date}`;
  const slotId = `${dayId}_${shiftId}_${slotIndex}`;
  db.runSync(
    'UPDATE shift_slots SET assignedEmployees = ? WHERE id = ?;',
    [JSON.stringify(assignedEmployees), slotId]
  );
}