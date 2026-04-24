import { Employee } from '../types';

export const PRIMARY_PHARMACISTS: Employee[] = [
  { id: 'user1', name: 'user1', nameAr: 'مستخدم1', role: 'primary', targetMonthlyHours: 176, isLocked: false },
  { id: 'user2', name: 'user2', nameAr: 'مستخدم2', role: 'primary', targetMonthlyHours: 176, isLocked: false },
  { id: 'user3', name: 'user3', nameAr: 'مستخدم3', role: 'primary', targetMonthlyHours: 176, isLocked: false },
  { id: 'user4', name: 'user4', nameAr: 'مستخدم4', role: 'primary', targetMonthlyHours: 176, isLocked: false },
  { id: 'user5', name: 'user5', nameAr: 'مستخدم5', role: 'primary', targetMonthlyHours: 176, isLocked: false },
  { id: 'user6', name: 'user6', nameAr: 'مستخدم6', role: 'primary', targetMonthlyHours: 176, isLocked: false },
  { id: 'user7', name: 'user7', nameAr: 'مستخدم7', role: 'primary', targetMonthlyHours: 176, isLocked: false },
  { id: 'user8', name: 'user8', nameAr: 'مستخدم8', role: 'primary', targetMonthlyHours: 176, isLocked: false },
  { id: 'user9', name: 'user9', nameAr: 'مستخدم9', role: 'primary', targetMonthlyHours: 176, isLocked: true },
];

export const ASSISTANTS: Employee[] = [
  { id: 'user10', name: 'user10', nameAr: 'مستخدم10', role: 'assistant', targetMonthlyHours: 176, isLocked: false },
  { id: 'user11', name: 'user11', nameAr: 'مستخدم11', role: 'assistant', targetMonthlyHours: 176, isLocked: false },
  { id: 'user12', name: 'user12', nameAr: 'مستخدم12', role: 'assistant', targetMonthlyHours: 176, isLocked: false },
];

export const ALL_EMPLOYEES: Employee[] = [...PRIMARY_PHARMACISTS, ...ASSISTANTS];