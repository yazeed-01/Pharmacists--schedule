import { create } from 'zustand';
import { ScheduleMonth } from '../types';
import { generateSchedule, regenerateUntilBalanced } from '../algo/algorithm';
import { insertSchedule, getSchedule, getLatestSchedule, approveSchedule as dbApprove, deleteSchedule } from '../db/repositories/scheduleRepo';
import { ALL_EMPLOYEES } from '../constants/employees';
import { getAllEmployees } from '../db/repositories/employeeRepo';
import { getAllAvoidPairs } from '../db/repositories/avoidRepo';

interface ScheduleState {
  currentSchedule: ScheduleMonth | null;
  isGenerating: boolean;
  selectedMonth: number;
  selectedYear: number;

  setSelectedMonth: (month: number) => void;
  setSelectedYear: (year: number) => void;
  generate: (targetMonthlyHours: number) => void;
  regenerate: (targetMonthlyHours: number) => void;
  approve: () => void;
  loadSchedule: (month: number, year: number) => void;
  updateSchedule: (schedule: ScheduleMonth) => void;
  removeSchedule: (id: string) => void;
}

export const useScheduleStore = create<ScheduleState>((set, get) => ({
  currentSchedule: null,
  isGenerating: false,
  selectedMonth: new Date().getMonth() + 1,
  selectedYear: new Date().getFullYear(),

  setSelectedMonth: (month) => set({ selectedMonth: month }),
  setSelectedYear: (year) => set({ selectedYear: year }),

  generate: (targetMonthlyHours) => {
    set({ isGenerating: true });
    const { selectedMonth, selectedYear } = get();
    const employees = getAllEmployees();
    const avoidPairs = getAllAvoidPairs();
    const schedule = regenerateUntilBalanced(
      selectedMonth, selectedYear, targetMonthlyHours, employees.length > 0 ? employees : ALL_EMPLOYEES, 1, avoidPairs
    );
    insertSchedule(schedule);
    set({ currentSchedule: schedule, isGenerating: false });
  },

  regenerate: (targetMonthlyHours) => {
    set({ isGenerating: true });
    const { selectedMonth, selectedYear } = get();
    const oldSchedule = get().currentSchedule;
    const employees = getAllEmployees();
    const avoidPairs = getAllAvoidPairs();
    const schedule = regenerateUntilBalanced(
      selectedMonth, selectedYear, targetMonthlyHours, employees.length > 0 ? employees : ALL_EMPLOYEES, 1, avoidPairs
    );
    insertSchedule(schedule);
    if (oldSchedule) {
      deleteSchedule(oldSchedule.id);
    }
    set({ currentSchedule: schedule, isGenerating: false });
  },

  approve: () => {
    const { currentSchedule } = get();
    if (!currentSchedule) return;
    // Persist latest state (including any manual edits) then mark approved
    insertSchedule(currentSchedule);
    dbApprove(currentSchedule.id);
    set({ currentSchedule: { ...currentSchedule, approved: true } });
  },

  loadSchedule: (month, year) => {
    const schedule = getLatestSchedule(month, year);
    set({ currentSchedule: schedule, selectedMonth: month, selectedYear: year });
  },

  updateSchedule: (schedule) => {
    insertSchedule(schedule);
    set({ currentSchedule: schedule });
  },

  removeSchedule: (id) => {
    deleteSchedule(id);
    const { currentSchedule } = get();
    if (currentSchedule?.id === id) {
      set({ currentSchedule: null });
    }
  },
}));