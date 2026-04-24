export type Role = 'primary' | 'assistant' | 'any';
export type SwapStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
export type DayType = 'sunday_thu' | 'friday' | 'saturday';
export type ShiftId = 'A' | 'BC';

export interface Employee {
  id: string;
  name: string;
  nameAr: string;
  role: Role;
  targetMonthlyHours: number;
  isLocked?: boolean;
}

export interface ShiftSlot {
  startTime: string;
  endTime: string;
  requiredRole: Role;
  requiredCount: number;
  assignedEmployees: string[];
  hours: number;
}

export interface ShiftContainer {
  shiftId: ShiftId;
  dayType: DayType;
  slots: ShiftSlot[];
}

export interface ScheduleDay {
  date: string;
  dayType: DayType;
  shifts: ShiftContainer[];
}

export interface ScheduleMonth {
  id: string;
  month: number;
  year: number;
  targetMonthlyHours: number;
  days: ScheduleDay[];
  approved: boolean;
}

export interface SwapRequest {
  id: string;
  scheduleId: string;
  // Day X — where A works and wants off; B will cover this
  date: string;
  shiftId: ShiftId;
  slotIndex: number;
  originalEmployeeId: string;   // A (wants holiday on date)
  substituteEmployeeId: string; // B (covers A on date, gets substituteDate off)
  // Day Y — where B works and A will cover in return
  substituteDate: string;
  substituteShiftId: ShiftId;
  substituteSlotIndex: number;
  status: SwapStatus;
  createdAt: string;
}

export interface DailyShiftTemplate {
  dayType: DayType;
  shiftId: ShiftId;
  slots: Omit<ShiftSlot, 'assignedEmployees'>[];
}

export interface HoursEntry {
  employeeId: string;
  accumulatedHours: number;
}