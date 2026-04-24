import { create } from 'zustand';

interface SettingsState {
  targetMonthlyHours: number;
  language: 'en' | 'ar';
  scheduleApproved: boolean;

  setTargetMonthlyHours: (hours: number) => void;
  setLanguage: (lang: 'en' | 'ar') => void;
  setScheduleApproved: (approved: boolean) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  targetMonthlyHours: 176,
  language: 'ar',
  scheduleApproved: false,

  setTargetMonthlyHours: (hours) => set({ targetMonthlyHours: hours }),
  setLanguage: (lang) => set({ language: lang }),
  setScheduleApproved: (approved) => set({ scheduleApproved: approved }),
}));