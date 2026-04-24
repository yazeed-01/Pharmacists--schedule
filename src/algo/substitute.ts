import { Employee, ScheduleDay, ShiftId } from '../types';

export interface SwapCandidate {
  substituteId: string;
  /** Day Y — the day B currently works and A will cover in return */
  substituteDate: string;
  substituteShiftId: ShiftId;
  substituteSlotIndex: number;
  /** Days between day X and day Y — lower is better */
  dayDelta: number;
}

/**
 * Finds bilateral swap candidates for a holiday request.
 *
 * Employee A wants day X off (A is scheduled that day).
 * We find employee B such that:
 *   - B is NOT working on day X  (B can cover A)
 *   - B IS working on some day Y (A can cover B in return)
 *   - A is NOT working on day Y  (A is free to cover B)
 *   - B's slot on day Y requires the same role as A
 *
 * When the swap is accepted:
 *   Day X: B works (A's shift), A is off
 *   Day Y: A works (B's shift), B is off
 */
export function findBestSwaps(
  employees: Employee[],
  schedule: ScheduleDay[],
  dateX: string,           // day X — A's work day, wants off
  shiftIdX: ShiftId,       // A's shift on day X
  slotIndexX: number,      // A's slot on day X
  originalEmployeeId: string  // A
): SwapCandidate[] {
  const empA = employees.find(e => e.id === originalEmployeeId);
  if (!empA) return [];

  const dayX = schedule.find(d => d.date === dateX);
  if (!dayX) return [];

  // Confirm A is actually in that slot
  const slotX = dayX.shifts.find(s => s.shiftId === shiftIdX)?.slots[slotIndexX];
  if (!slotX || !slotX.assignedEmployees.includes(originalEmployeeId)) return [];

  const requiredRole = slotX.requiredRole;

  // Days where A is NOT working (A can cover someone else on those days)
  const daysAIsOff = new Set(
    schedule
      .filter(d => d.date > dateX && !isWorkingOnDay(d, originalEmployeeId))
      .map(d => d.date)
  );

  const candidates: SwapCandidate[] = [];

  for (const empB of employees) {
    if (empB.id === originalEmployeeId) continue;
    if (empB.role !== requiredRole) continue;
    // user9 never swaps — his schedule is fixed
    if (empB.id === 'user9') continue;

    // B must NOT be working on day X
    if (isWorkingOnDay(dayX, empB.id)) continue;

    // Find days Y where B works and A is free
    for (const dayY of schedule) {
      if (!daysAIsOff.has(dayY.date)) continue;

      // Find which slot B is in on day Y (same role)
      for (const shift of dayY.shifts) {
        for (let si = 0; si < shift.slots.length; si++) {
          const slot = shift.slots[si];
          if (slot.requiredRole !== requiredRole) continue;
          if (!slot.assignedEmployees.includes(empB.id)) continue;

          const dayDelta = dateDiff(dateX, dayY.date);
          candidates.push({
            substituteId: empB.id,
            substituteDate: dayY.date,
            substituteShiftId: shift.shiftId,
            substituteSlotIndex: si,
            dayDelta,
          });
        }
      }
    }
  }

  // Sort: prefer smallest day gap, then alphabetical for tie-breaking
  candidates.sort((a, b) => a.dayDelta - b.dayDelta || a.substituteId.localeCompare(b.substituteId));

  // Deduplicate: keep only one (best) day Y per substitute
  const seen = new Set<string>();
  return candidates.filter(c => {
    if (seen.has(c.substituteId)) return false;
    seen.add(c.substituteId);
    return true;
  });
}

function isWorkingOnDay(day: ScheduleDay, employeeId: string): boolean {
  return day.shifts.some(sh => sh.slots.some(sl => sl.assignedEmployees.includes(employeeId)));
}

function dateDiff(dateA: string, dateB: string): number {
  return Math.abs(new Date(dateB).getTime() - new Date(dateA).getTime()) / 86400000;
}
