import { Employee, HoursEntry, ScheduleDay, ShiftSlot } from '../types';

export function initHoursTracker(employees: Employee[]): Map<string, number> {
  const hours = new Map<string, number>();
  for (const emp of employees) {
    hours.set(emp.id, 0);
  }
  return hours;
}

export function addShiftHours(hours: Map<string, number>, employeeId: string, shiftHours: number): void {
  const current = hours.get(employeeId) ?? 0;
  hours.set(employeeId, current + shiftHours);
}

export function getHoursBalance(
  hours: Map<string, number>,
  employees: Employee[],
  targetHours: number
): { employeeId: string; hours: number; deviation: number }[] {
  return employees.map(emp => {
    const h = hours.get(emp.id) ?? 0;
    return {
      employeeId: emp.id,
      hours: h,
      deviation: h - targetHours,
    };
  });
}

export function getEmployeesSortedByHours(
  employees: Employee[],
  hours: Map<string, number>,
  role?: 'primary' | 'assistant'
): Employee[] {
  let filtered = employees;
  if (role) {
    filtered = employees.filter(e => e.role === role);
  }
  return [...filtered].sort((a, b) => {
    const ha = hours.get(a.id) ?? 0;
    const hb = hours.get(b.id) ?? 0;
    return ha - hb;
  });
}

export function getDeviationScore(
  employees: Employee[],
  hours: Map<string, number>,
  targetHours: number
): number {
  let totalDeviation = 0;
  for (const emp of employees) {
    const h = hours.get(emp.id) ?? 0;
    totalDeviation += Math.abs(h - targetHours);
  }
  return totalDeviation;
}