import { Employee, ScheduleDay, ShiftContainer, ShiftSlot } from '../types';
import { SHIFT_TEMPLATES, getTemplatesForDayType } from '../constants/shifts';

export function getDayType(date: Date): 'sunday_thu' | 'friday' | 'saturday' {
  const day = date.getDay();
  if (day === 5) return 'friday';
  if (day === 6) return 'saturday';
  return 'sunday_thu';
}

export function buildEmptyShifts(dayType: 'sunday_thu' | 'friday' | 'saturday'): ShiftContainer[] {
  const templates = getTemplatesForDayType(dayType);
  return templates.map(t => ({
    shiftId: t.shiftId,
    dayType: t.dayType,
    slots: t.slots.map(s => ({
      ...s,
      assignedEmployees: [] as string[],
    })),
  })).sort((a, b) => (a.shiftId === 'A' ? -1 : 1));
}

export function getEmployeesWorkingOnDay(day: ScheduleDay, employeeId: string): boolean {
  for (const shift of day.shifts) {
    for (const slot of shift.slots) {
      if (slot.assignedEmployees.includes(employeeId)) return true;
    }
  }
  return false;
}

export function canAssignToSlot(
  employee: Employee,
  slot: ShiftSlot,
  day: ScheduleDay,
  accumulatedHours: number,
  targetHours: number
): boolean {
  if (slot.assignedEmployees.length >= slot.requiredCount) return false;
  if (employee.role !== slot.requiredRole) return false;
  if (getEmployeesWorkingOnDay(day, employee.id)) return false;
  if (accumulatedHours + slot.hours > targetHours + 4) return false;
  return true;
}

export function assignEmployeeToSlot(
  day: ScheduleDay,
  shiftId: 'A' | 'BC',
  slotIndex: number,
  employeeId: string
): void {
  const shift = day.shifts.find(s => s.shiftId === shiftId);
  if (shift && shift.slots[slotIndex]) {
    shift.slots[slotIndex].assignedEmployees.push(employeeId);
  }
}

export function removeEmployeeFromSlot(
  day: ScheduleDay,
  shiftId: 'A' | 'BC',
  slotIndex: number,
  employeeId: string
): void {
  const shift = day.shifts.find(s => s.shiftId === shiftId);
  if (shift && shift.slots[slotIndex]) {
    shift.slots[slotIndex].assignedEmployees = shift.slots[slotIndex].assignedEmployees.filter(
      id => id !== employeeId
    );
  }
}

export function calculateAccumulatedHours(schedule: ScheduleDay[], employeeId: string): number {
  let total = 0;
  for (const day of schedule) {
    for (const shift of day.shifts) {
      for (const slot of shift.slots) {
        if (slot.assignedEmployees.includes(employeeId)) {
          total += slot.hours;
        }
      }
    }
  }
  return total;
}

export function assignUser9Lock(day: ScheduleDay): void {
  if (day.dayType === 'sunday_thu') {
    const shiftA = day.shifts.find(s => s.shiftId === 'A');
    if (shiftA && shiftA.slots.length > 0 && shiftA.slots[0].requiredRole === 'primary') {
      if (!shiftA.slots[0].assignedEmployees.includes('user9')) {
        shiftA.slots[0].assignedEmployees = ['user9'];
      }
    }
  }
}