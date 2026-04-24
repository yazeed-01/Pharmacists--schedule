import { Employee, ScheduleDay, ScheduleMonth } from '../types';
import { ALL_EMPLOYEES } from '../constants/employees';
import { getDayType, buildEmptyShifts } from './constraints';
export interface AvoidPair { empA: string; empB: string; }

function getShiftAssigned(day: ScheduleDay, shiftId: string): string[] {
  const shift = day.shifts.find(s => s.shiftId === shiftId);
  if (!shift) return [];
  return shift.slots.flatMap(sl => sl.assignedEmployees);
}

function hasConflict(empId: string, assignedInShift: string[], avoidPairs: AvoidPair[]): boolean {
  return assignedInShift.some(other =>
    avoidPairs.some(p =>
      (p.empA === empId && p.empB === other) || (p.empB === empId && p.empA === other)
    )
  );
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function dateStr(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getBCWorkers(days: ScheduleDay[], date: string): Set<string> {
  const out = new Set<string>();
  const day = days.find(d => d.date === date);
  if (!day) return out;
  const bc = day.shifts.find(s => s.shiftId === 'BC');
  if (!bc) return out;
  for (const slot of bc.slots)
    for (const id of slot.assignedEmployees) out.add(id);
  return out;
}

function isWorkingOnDay(day: ScheduleDay, empId: string): boolean {
  for (const shift of day.shifts)
    for (const slot of shift.slots)
      if (slot.assignedEmployees.includes(empId)) return true;
  return false;
}

/** True if empId worked BC on `day`, so they must rest the next day. */
function workedBCOnDay(day: ScheduleDay, empId: string): boolean {
  const bc = day.shifts.find(s => s.shiftId === 'BC');
  if (!bc) return false;
  return bc.slots.some(sl => sl.assignedEmployees.includes(empId));
}

export function generateSchedule(
  month: number,
  year: number,
  targetMonthlyHours: number,
  employees: Employee[] = ALL_EMPLOYEES,
  avoidPairs: AvoidPair[] = []
): ScheduleMonth {
  const daysInMonth = new Date(year, month, 0).getDate();
  const hours = new Map<string, number>();
  for (const emp of employees) hours.set(emp.id, 0);

  const primaries = employees.filter(e => e.role === 'primary');
  const assistants = employees.filter(e => e.role === 'assistant');
  const poolFor = (role: string) =>
    role === 'primary' ? primaries : role === 'assistant' ? assistants : employees;

  const scheduleDays: ScheduleDay[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month - 1, day);
    const ds = dateStr(year, month, day);
    const dayType = getDayType(date);
    scheduleDays.push({ date: ds, dayType, shifts: buildEmptyShifts(dayType) });
  }

  // ── PHASE 1: user9's fixed slot (Sun-Thu Shift A slot 0) ──────────────
  for (const day of scheduleDays) {
    if (day.dayType !== 'sunday_thu') continue;
    const shiftA = day.shifts.find(s => s.shiftId === 'A');
    if (!shiftA || !shiftA.slots[0]) continue;
    const abdHours = hours.get('user9') ?? 0;
    const slotHours = shiftA.slots[0].hours;
    // Cap user9 at target so he doesn't over-accumulate
    if (abdHours + slotHours <= targetMonthlyHours) {
      shiftA.slots[0].assignedEmployees.push('user9');
      hours.set('user9', abdHours + slotHours);
    }
  }

  // ── PHASE 2: Fill BC shifts — least-hours first, BC rest rule enforced ────
  for (let di = 0; di < scheduleDays.length; di++) {
    const day = scheduleDays[di];
    const bc = day.shifts.find(s => s.shiftId === 'BC');
    if (!bc) continue;

    const mustRest = di > 0 ? getBCWorkers(scheduleDays, scheduleDays[di - 1].date) : new Set<string>();

    for (const slot of bc.slots) {
      const pool = poolFor(slot.requiredRole);
      let needed = slot.requiredCount - slot.assignedEmployees.length;

      while (needed > 0) {
        // Recompute shiftAssigned each pick so avoid-pair check includes
        // employees assigned in previous iterations of this same slot.
        const shiftAssigned = getShiftAssigned(day, 'BC');
        const candidates = shuffle([...pool])
          .filter(emp => {
            if (emp.id === 'user9') return false;
            if (mustRest.has(emp.id)) return false;
            if (isWorkingOnDay(day, emp.id)) return false;
            if (hasConflict(emp.id, shiftAssigned, avoidPairs)) return false;
            return true;
          })
          .sort((a, b) => (hours.get(a.id) ?? 0) - (hours.get(b.id) ?? 0));

        if (candidates.length === 0) break;
        slot.assignedEmployees.push(candidates[0].id);
        hours.set(candidates[0].id, (hours.get(candidates[0].id) ?? 0) + slot.hours);
        needed--;
      }
    }
  }

  // ── PHASE 3: Fill Shift A slots — least-hours first, BC rest enforced ─────
  for (let di = 0; di < scheduleDays.length; di++) {
    const day = scheduleDays[di];
    const shiftA = day.shifts.find(s => s.shiftId === 'A');
    if (!shiftA) continue;

    const mustRest = di > 0 ? getBCWorkers(scheduleDays, scheduleDays[di - 1].date) : new Set<string>();

    for (let si = 0; si < shiftA.slots.length; si++) {
      const slot = shiftA.slots[si];

      if (day.dayType === 'sunday_thu' && si === 0 && slot.assignedEmployees.length > 0) continue;

      let needed = slot.requiredCount - slot.assignedEmployees.length;
      if (needed <= 0) continue;

      const pool = poolFor(slot.requiredRole);

      while (needed > 0) {
        // Recompute shiftAssigned each pick so avoid-pair check includes
        // employees assigned in previous iterations of this same slot.
        const shiftAssigned = getShiftAssigned(day, 'A');
        const candidates = shuffle([...pool])
          .filter(emp => {
            if (emp.id === 'user9') return false;
            if (mustRest.has(emp.id)) return false;
            if (isWorkingOnDay(day, emp.id)) return false;
            if (hasConflict(emp.id, shiftAssigned, avoidPairs)) return false;
            return true;
          })
          .sort((a, b) => (hours.get(a.id) ?? 0) - (hours.get(b.id) ?? 0));

        if (candidates.length === 0) break;
        slot.assignedEmployees.push(candidates[0].id);
        hours.set(candidates[0].id, (hours.get(candidates[0].id) ?? 0) + slot.hours);
        needed--;
      }
    }
  }

  // ── PHASE 4: Aggressive rebalance ────────────────────────────────────────
  syncHours(scheduleDays, employees, hours);
  rebalance(scheduleDays, employees, hours, avoidPairs);

  // ── PHASE 5: Hard trim — nobody allowed over targetMonthlyHours ───────────
  syncHours(scheduleDays, employees, hours);
  trimOverTarget(scheduleDays, employees, hours, targetMonthlyHours, avoidPairs);

  return {
    id: generateId(),
    month,
    year,
    targetMonthlyHours,
    days: scheduleDays,
    approved: false,
  };
}

/** Recompute hours map from the actual schedule assignments. */
function syncHours(days: ScheduleDay[], employees: Employee[], hours: Map<string, number>): void {
  for (const emp of employees) hours.set(emp.id, 0);
  for (const day of days)
    for (const shift of day.shifts)
      for (const slot of shift.slots)
        for (const id of slot.assignedEmployees)
          hours.set(id, (hours.get(id) ?? 0) + slot.hours);
}

/**
 * Repeatedly tries to swap one shift from the most-overworked employee to
 * the most-underworked eligible employee, across ALL pairs (not just the
 * extreme pair). Continues until no swap reduces the max-min gap.
 */
function rebalance(
  days: ScheduleDay[],
  employees: Employee[],
  hours: Map<string, number>,
  avoidPairs: AvoidPair[]
): void {
  const primaries = employees.filter(e => e.role === 'primary' && e.id !== 'user9');
  const assistants = employees.filter(e => e.role === 'assistant');

  for (const group of [primaries, assistants]) {
    if (group.length < 2) continue;

    let improved = true;
    let safetyLimit = 200;

    while (improved && safetyLimit-- > 0) {
      improved = false;

      // Sort highest → lowest
      const ranked = [...group].sort((a, b) => (hours.get(b.id) ?? 0) - (hours.get(a.id) ?? 0));
      const maxH = hours.get(ranked[0].id) ?? 0;
      const minH = hours.get(ranked[ranked.length - 1].id) ?? 0;

      // Stop when the gap is within one A-shift (9h); can't do better given constraints
      if (maxH - minH <= 9) break;

      // Try every (high, low) pair until we find one swap
      outerPair:
      for (const high of ranked) {
        const highH = hours.get(high.id) ?? 0;

        // Candidate replacements: everyone with less hours than high, in ascending order
        const lows = ranked
          .filter(e => e.id !== high.id && (hours.get(e.id) ?? 0) < highH)
          .sort((a, b) => (hours.get(a.id) ?? 0) - (hours.get(b.id) ?? 0));

        for (const low of lows) {
          // Skip if swapping wouldn't reduce the gap meaningfully
          if (highH - (hours.get(low.id) ?? 0) <= 9) continue;

          if (trySwap(days, high.id, low.id, high.role, hours, avoidPairs)) {
            improved = true;
            break outerPair;
          }
        }
      }
    }
  }
}

/**
 * Finds a slot assigned to `fromId` that can legally be given to `toId`,
 * performs the swap in-place, and updates hours. Returns true on success.
 */
function trySwap(
  days: ScheduleDay[],
  fromId: string,
  toId: string,
  role: string,
  hours: Map<string, number>,
  avoidPairs: AvoidPair[]
): boolean {
  for (let di = 0; di < days.length; di++) {
    const day = days[di];
    for (const shift of day.shifts) {
      for (let si = 0; si < shift.slots.length; si++) {
        const slot = shift.slots[si];

        // Never touch user9's locked slot
        if (day.dayType === 'sunday_thu' && shift.shiftId === 'A' && si === 0) continue;

        const empIndex = slot.assignedEmployees.indexOf(fromId);
        if (empIndex === -1) continue;
        if ((slot.requiredRole as string) !== 'any' && slot.requiredRole !== role) continue;

        // toId must not already be working this day
        if (isWorkingOnDay(day, toId)) continue;

        // BC rest rule: toId must not have worked BC yesterday
        if (di > 0 && workedBCOnDay(days[di - 1], toId)) continue;

        // BC rest rule: if toId takes a BC slot, they must be free the next day
        if (shift.shiftId === 'BC' && di + 1 < days.length) {
          if (isWorkingOnDay(days[di + 1], toId)) continue;
        }

        // Avoid pairs: toId must not conflict with remaining shift workers
        const othersInShift = getShiftAssigned(day, shift.shiftId).filter(id => id !== fromId);
        if (hasConflict(toId, othersInShift, avoidPairs)) continue;

        // Perform the swap
        slot.assignedEmployees[empIndex] = toId;
        hours.set(fromId, (hours.get(fromId) ?? 0) - slot.hours);
        hours.set(toId, (hours.get(toId) ?? 0) + slot.hours);

        // If toId now works BC, enforce rest: remove them from next day
        if (shift.shiftId === 'BC' && di + 1 < days.length) {
          removeFromDay(days[di + 1], toId, hours);
  
        }

        return true;
      }
    }
  }
  return false;
}


/**
 * For every employee over targetHours: try to swap one of their shifts to an
 * underworked eligible employee. If no swap is possible, just remove them from
 * that slot (leave it empty) so nobody exceeds target.
 */
function trimOverTarget(
  days: ScheduleDay[],
  employees: Employee[],
  hours: Map<string, number>,
  targetHours: number,
  avoidPairs: AvoidPair[]
): void {
  const nonUser9 = employees.filter(e => e.id !== 'user9');

  for (const emp of nonUser9) {
    let safety = 20;
    while ((hours.get(emp.id) ?? 0) > targetHours && safety-- > 0) {
      const excess = (hours.get(emp.id) ?? 0) - targetHours;

      // Find the slot to remove: prefer smallest slot that covers the excess
      let bestDay: ScheduleDay | null = null;
      let bestShift: any = null;
      let bestSlot: any = null;
      let bestIdx = -1;
      let bestSlotHours = Infinity;

      for (const day of days) {
        for (const shift of day.shifts) {
          for (let si = 0; si < shift.slots.length; si++) {
            const slot = shift.slots[si];
            // Never touch user9's locked slot
            if (day.dayType === 'sunday_thu' && shift.shiftId === 'A' && si === 0) continue;
            const idx = slot.assignedEmployees.indexOf(emp.id);
            if (idx === -1) continue;
            if (slot.hours >= excess && slot.hours < bestSlotHours) {
              bestDay = day; bestShift = shift; bestSlot = slot;
              bestIdx = idx; bestSlotHours = slot.hours;
            }
          }
        }
      }

      // Fallback: pick any slot if no ideal one found
      if (!bestDay) {
        outer:
        for (const day of days) {
          for (const shift of day.shifts) {
            for (let si = 0; si < shift.slots.length; si++) {
              const slot = shift.slots[si];
              if (day.dayType === 'sunday_thu' && shift.shiftId === 'A' && si === 0) continue;
              const idx = slot.assignedEmployees.indexOf(emp.id);
              if (idx === -1) continue;
              bestDay = day; bestShift = shift; bestSlot = slot; bestIdx = idx;
              break outer;
            }
          }
        }
      }

      if (!bestDay || bestIdx === -1) break;

      // Try to find an underworked replacement
      const underworked = employees
        .filter(e => {
          if (e.id === emp.id) return false;
          if ((bestSlot.requiredRole as string) !== 'any' && e.role !== bestSlot.requiredRole) return false;
          if ((hours.get(e.id) ?? 0) + bestSlot.hours > targetHours) return false;
          if (isWorkingOnDay(bestDay!, e.id)) return false;
          const di = days.indexOf(bestDay!);
          if (di > 0 && workedBCOnDay(days[di - 1], e.id)) return false;
          if (bestShift.shiftId === 'BC' && di + 1 < days.length && isWorkingOnDay(days[di + 1], e.id)) return false;
          const others = getShiftAssigned(bestDay!, bestShift.shiftId).filter(id => id !== emp.id);
          if (hasConflict(e.id, others, avoidPairs)) return false;
          return true;
        })
        .sort((a, b) => (hours.get(a.id) ?? 0) - (hours.get(b.id) ?? 0));

      if (underworked.length > 0) {
        const repl = underworked[0];
        bestSlot.assignedEmployees[bestIdx] = repl.id;
        hours.set(emp.id, (hours.get(emp.id) ?? 0) - bestSlot.hours);
        hours.set(repl.id, (hours.get(repl.id) ?? 0) + bestSlot.hours);
        if (bestShift.shiftId === 'BC') {
          const di = days.indexOf(bestDay);
          if (di + 1 < days.length) removeFromDay(days[di + 1], repl.id, hours);
        }
      } else {
        // No replacement — just remove to enforce the hard cap
        bestSlot.assignedEmployees.splice(bestIdx, 1);
        hours.set(emp.id, (hours.get(emp.id) ?? 0) - bestSlot.hours);
      }
    }
  }
}

function removeFromDay(day: ScheduleDay, empId: string, hours: Map<string, number>): void {
  for (const shift of day.shifts) {
    for (const slot of shift.slots) {
      const idx = slot.assignedEmployees.indexOf(empId);
      if (idx !== -1) {
        slot.assignedEmployees.splice(idx, 1);
        hours.set(empId, Math.max(0, (hours.get(empId) ?? 0) - slot.hours));
        return;
      }
    }
  }
}

export function regenerateUntilBalanced(
  month: number,
  year: number,
  targetMonthlyHours: number,
  employees: Employee[] = ALL_EMPLOYEES,
  _maxAttempts: number = 1,
  avoidPairs: AvoidPair[] = []
): ScheduleMonth {
  return generateSchedule(month, year, targetMonthlyHours, employees, avoidPairs);
}
