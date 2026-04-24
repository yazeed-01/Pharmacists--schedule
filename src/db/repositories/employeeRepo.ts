import { getDb } from '../init';
import { Employee } from '../../types';

function rowToEmployee(row: any): Employee {
  return {
    id: row.id,
    name: row.name,
    nameAr: row.nameAr,
    role: row.role as 'primary' | 'assistant',
    targetMonthlyHours: row.targetMonthlyHours,
    isLocked: row.isLocked === 1,
  };
}

export function getAllEmployees(): Employee[] {
  const db = getDb();
  const rows = db.getAllSync('SELECT * FROM employees ORDER BY role, name;') as any[];
  return rows.map(rowToEmployee);
}

export function getEmployeeById(id: string): Employee | null {
  const db = getDb();
  const row = db.getFirstSync('SELECT * FROM employees WHERE id = ?;', [id]) as any;
  if (!row) return null;
  return rowToEmployee(row);
}

export function insertEmployee(emp: Employee): void {
  const db = getDb();
  db.runSync(
    'INSERT OR IGNORE INTO employees (id, name, nameAr, role, targetMonthlyHours, isLocked) VALUES (?, ?, ?, ?, ?, ?);',
    [emp.id, emp.name, emp.nameAr, emp.role, emp.targetMonthlyHours, emp.isLocked ? 1 : 0]
  );
}

export function updateEmployee(emp: Employee): void {
  const db = getDb();
  db.runSync(
    'UPDATE employees SET name = ?, nameAr = ?, targetMonthlyHours = ? WHERE id = ?;',
    [emp.name, emp.nameAr, emp.targetMonthlyHours, emp.id]
  );
}

export function updateEmployeeTargetHours(id: string, targetHours: number): void {
  const db = getDb();
  db.runSync('UPDATE employees SET targetMonthlyHours = ? WHERE id = ?;', [targetHours, id]);
}

export function deleteEmployee(id: string): void {
  const db = getDb();
  db.runSync('DELETE FROM employees WHERE id = ? AND isLocked = 0;', [id]);
}
