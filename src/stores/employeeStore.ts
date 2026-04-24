import { create } from 'zustand';
import { Employee } from '../types';
import { getAllEmployees, insertEmployee, deleteEmployee, updateEmployee as dbUpdateEmployee, updateEmployeeTargetHours } from '../db/repositories/employeeRepo';

interface EmployeeState {
  employees: Employee[];
  loadEmployees: () => void;
  addEmployee: (emp: Omit<Employee, 'targetMonthlyHours' | 'isLocked'> & { targetMonthlyHours?: number }) => void;
  removeEmployee: (id: string) => void;
  updateEmployee: (emp: Employee) => void;
  updateTargetHours: (id: string, hours: number) => void;
}

export const useEmployeeStore = create<EmployeeState>((set) => ({
  employees: [],

  loadEmployees: () => {
    const employees = getAllEmployees();
    set({ employees });
  },

  addEmployee: (emp) => {
    const newEmp: Employee = {
      ...emp,
      targetMonthlyHours: emp.targetMonthlyHours ?? 176,
      isLocked: false,
    };
    insertEmployee(newEmp);
    const employees = getAllEmployees();
    set({ employees });
  },

  removeEmployee: (id) => {
    deleteEmployee(id);
    const employees = getAllEmployees();
    set({ employees });
  },

  updateEmployee: (emp) => {
    dbUpdateEmployee(emp);
    const employees = getAllEmployees();
    set({ employees });
  },

  updateTargetHours: (id, hours) => {
    updateEmployeeTargetHours(id, hours);
    const employees = getAllEmployees();
    set({ employees });
  },
}));
