import { ScheduleMonth, Employee } from '../types';

export function generatePDFHtml(
  schedule: ScheduleMonth,
  employees: Employee[],
  language: 'en' | 'ar'
): string {
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const isAr = language === 'ar';

  const title = isAr
    ? `جدول الصيدليّات - ${schedule.month}/${schedule.year}`
    : `Pharmacist Schedule - ${schedule.month}/${schedule.year}`;

  const labelEmp = isAr ? 'الموظف' : 'Employee';
  const labelTotal = isAr ? 'الإجمالي' : 'Total';
  const labelHours = isAr ? 'ساعة' : 'hours';

  const hours = new Map<string, number>();
  const assignments = new Map<string, Map<string, string>>();

  for (const emp of employees) {
    hours.set(emp.id, 0);
    assignments.set(emp.id, new Map());
  }

  for (const day of schedule.days) {
    for (const shift of day.shifts) {
      for (const slot of shift.slots) {
        for (const empId of slot.assignedEmployees) {
          const current = hours.get(empId) ?? 0;
          hours.set(empId, current + slot.hours);
          assignments.get(empId)?.set(day.date, shift.shiftId);
        }
      }
    }
  }

  // Day headers
  const dayHeaders = schedule.days.map(d => {
    const dayNum = d.date.split('-')[2];
    return `<th style="padding:3px;font-size:9px;min-width:22px;">${dayNum}</th>`;
  }).join('');

  // Day-of-week row
  const dayOfWeekRow = schedule.days.map(d => {
    const date = new Date(parseInt(d.date.split('-')[0]), parseInt(d.date.split('-')[1]) - 1, parseInt(d.date.split('-')[2]));
    const dow = isAr
      ? ['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'][date.getDay()]
      : ['Su','Mo','Tu','We','Th','Fr','Sa'][date.getDay()];
    return `<td style="font-size:7px;color:#888;padding:1px;">${dow}</td>`;
  }).join('');

  const rows = employees.map(emp => {
    const empAssignments = assignments.get(emp.id) ?? new Map();
    const totalHours = hours.get(emp.id) ?? 0;
    const name = isAr ? emp.nameAr : emp.name;

    const cells = schedule.days.map(day => {
      const assignment = empAssignments.get(day.date);
      if (!assignment) return '<td style="background:#f5f5f5;text-align:center;font-size:8px;">-</td>';
      const color = assignment === 'A' ? '#c8e6c9' : '#bbdefb';
      return `<td style="background:${color};text-align:center;font-weight:bold;font-size:8px;">${assignment}</td>`;
    }).join('');

    const nameStyle = emp.isLocked ? 'font-weight:bold;background:#fff3e0;' : 'font-weight:bold;';
    const lockIcon = emp.isLocked ? ' 🔒' : '';
    const hoursColor = Math.abs(totalHours - schedule.targetMonthlyHours) > 8 ? '#f44336' : '#4caf50';

    return `<tr><td style="${nameStyle}font-size:9px;padding:3px;">${name}${lockIcon}</td>${cells}<td style="font-weight:bold;color:${hoursColor};font-size:9px;text-align:center;">${totalHours.toFixed(1)}${lockIcon ? '' : ''}</td></tr>`;
  }).join('');

  return `<!DOCTYPE html>
<html dir="${dir}">
<head>
  <meta charset="utf-8">
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; direction: ${dir}; margin: 8px; font-size: 10px; }
    h1 { text-align: center; font-size: 16px; margin: 5px 0; }
    h3 { text-align: center; font-size: 11px; color: #666; margin: 3px 0 8px; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #1B6B4A; color: white; padding: 3px 2px; font-size: 8px; }
    td { border: 1px solid #ddd; padding: 2px 1px; text-align: center; }
    tr:nth-child(even) { background: #fafafa; }
    .legend { margin-top: 6px; font-size: 9px; display: flex; gap: 10px; }
    .legend span { display: inline-block; padding: 2px 6px; border-radius: 3px; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <h3>${isAr ? 'الهدف' : 'Target'}: ${schedule.targetMonthlyHours} ${labelHours}</h3>
  <table>
    <thead>
      <tr><th style="min-width:60px;">${labelEmp}</th>${dayHeaders}<th>${labelTotal}</th></tr>
      <tr><td></td>${dayOfWeekRow}<td></td></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="legend">
    <span style="background:#c8e6c9;padding:2px 8px;border-radius:3px;">A = ${isAr ? 'المناوبة أ' : 'Shift A'}</span>
    <span style="background:#bbdefb;padding:2px 8px;border-radius:3px;">BC = ${isAr ? 'المناوبة ب ج' : 'Shift BC'}</span>
    <span style="background:#fff3e0;padding:2px 8px;border-radius:3px;">🔒 = ${isAr ? 'ثابت' : 'Locked'}</span>
  </div>
</body>
</html>`;
}