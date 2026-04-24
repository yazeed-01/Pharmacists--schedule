import { DailyShiftTemplate, DayType } from '../types';

function calcHours(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let minutes = eh * 60 + em - sh * 60 - sm;
  if (minutes <= 0) minutes += 24 * 60; // overnight shift
  return minutes / 60;
}

export const SHIFT_TEMPLATES: DailyShiftTemplate[] = [
  // Sunday-Thursday Shift A: slot 0 = user9 (primary), slot 1 = any role
  {
    dayType: 'sunday_thu',
    shiftId: 'A',
    slots: [
      { startTime: '07:30', endTime: '16:30', requiredRole: 'primary', requiredCount: 1, hours: calcHours('07:30', '16:30') },
      { startTime: '08:00', endTime: '17:00', requiredRole: 'any', requiredCount: 1, hours: calcHours('08:00', '17:00') },
    ],
  },
  // Sunday-Thursday Shift BC
  {
    dayType: 'sunday_thu',
    shiftId: 'BC',
    slots: [
      { startTime: '15:00', endTime: '08:00', requiredRole: 'primary', requiredCount: 2, hours: calcHours('15:00', '08:00') },
      { startTime: '15:00', endTime: '08:00', requiredRole: 'assistant', requiredCount: 1, hours: calcHours('15:00', '08:00') },
    ],
  },
  // Friday Shift A
  {
    dayType: 'friday',
    shiftId: 'A',
    slots: [
      { startTime: '07:30', endTime: '15:30', requiredRole: 'primary', requiredCount: 1, hours: calcHours('07:30', '15:30') },
      { startTime: '08:00', endTime: '15:00', requiredRole: 'primary', requiredCount: 1, hours: calcHours('08:00', '15:00') },
      { startTime: '08:00', endTime: '15:00', requiredRole: 'assistant', requiredCount: 1, hours: calcHours('08:00', '15:00') },
    ],
  },
  // Friday Shift BC
  {
    dayType: 'friday',
    shiftId: 'BC',
    slots: [
      { startTime: '15:00', endTime: '08:00', requiredRole: 'primary', requiredCount: 2, hours: calcHours('15:00', '08:00') },
    ],
  },
  // Saturday Shift A
  {
    dayType: 'saturday',
    shiftId: 'A',
    slots: [
      { startTime: '07:30', endTime: '15:30', requiredRole: 'primary', requiredCount: 1, hours: calcHours('07:30', '15:30') },
      { startTime: '08:00', endTime: '15:00', requiredRole: 'assistant', requiredCount: 1, hours: calcHours('08:00', '15:00') },
    ],
  },
  // Saturday Shift BC
  {
    dayType: 'saturday',
    shiftId: 'BC',
    slots: [
      { startTime: '15:00', endTime: '08:00', requiredRole: 'primary', requiredCount: 2, hours: calcHours('15:00', '08:00') },
    ],
  },
];

export function getTemplatesForDayType(dayType: DayType, shiftId?: string): DailyShiftTemplate[] {
  return SHIFT_TEMPLATES.filter(
    t => t.dayType === dayType && (shiftId === undefined || t.shiftId === shiftId)
  );
}