import { ScheduleMonth } from '../types';
import { ALL_EMPLOYEES } from '../constants/employees';

export function buildReviewPrompt(schedule: ScheduleMonth, language: 'en' | 'ar'): string {
  const scheduleData = serializeScheduleForAI(schedule);
  const hoursSummary = calculateHoursSummary(schedule);

  if (language === 'ar') {
    return 'You are an expert pharmacist scheduling assistant. Respond in Arabic only.\n\n' +
      'Rules:\n' +
      '1. user9 ONLY on Shift A Sun-Thu 07:30-16:30, NEVER on Fri/Sat\n' +
      '2. Every employee near ' + schedule.targetMonthlyHours + ' hours\n' +
      '3. No employee in more than one shift per day\n' +
      '4. Fair distribution\n\n' +
      'Hours:\n' + hoursSummary + '\n\n' +
      'Schedule:\n' + scheduleData + '\n\n' +
      'Respond in Arabic JSON only: {\"score\": <1-10>, \"suggestions\": [<string>], \"issues\": [<string>]}';
  }

  return 'You are an expert pharmacist scheduling assistant.\n\n' +
    'STRICT RULES:\n' +
    '1. user9 MUST ONLY be on Shift A on Sunday-Thursday (07:30-16:30). user9 NEVER works on Friday or Saturday.\n' +
    '2. Every employee should reach close to target of ' + schedule.targetMonthlyHours + ' hours (within +/-4 hours).\n' +
    '3. No employee works more than one shift per day.\n' +
    '4. Distribution must be fair among all employees of the same role.\n\n' +
    'Current hours per employee:\n' + hoursSummary + '\n\n' +
    'Schedule:\n' + scheduleData + '\n\n' +
    'Respond in JSON format only (no extra text, no markdown):\n' +
    '{\"score\": <number 1-10>, \"suggestions\": [<string>], \"issues\": [<string>]}';
}

function calculateHoursSummary(schedule: ScheduleMonth): string {
  const hours = new Map<string, number>();
  for (const emp of ALL_EMPLOYEES) { hours.set(emp.id, 0); }
  for (const day of schedule.days) {
    for (const shift of day.shifts) {
      for (const slot of shift.slots) {
        for (const empId of slot.assignedEmployees) {
          hours.set(empId, (hours.get(empId) ?? 0) + slot.hours);
        }
      }
    }
  }
  return ALL_EMPLOYEES.map(emp => {
    const h = hours.get(emp.id) ?? 0;
    const deviation = h - schedule.targetMonthlyHours;
    const status = Math.abs(deviation) <= 4 ? 'OK' : deviation > 0 ? 'OVER' : 'UNDER';
    return '- ' + emp.name + ': ' + h.toFixed(1) + 'h (target: ' + schedule.targetMonthlyHours + ', dev: ' + (deviation > 0 ? '+' : '') + deviation.toFixed(1) + ') [' + status + ']';
  }).join('\n');
}

function serializeScheduleForAI(schedule: ScheduleMonth): string {
  const lines: string[] = [];
  lines.push('Month: ' + schedule.month + '/' + schedule.year + ', Target Hours: ' + schedule.targetMonthlyHours);
  lines.push('---');
  for (const day of schedule.days) {
    const parts = day.date.split('-');
    const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    const dayOfWeek = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][date.getDay()];
    lines.push('Date: ' + day.date + ' (' + dayOfWeek + ') - Type: ' + day.dayType);
    for (const shift of day.shifts) {
      const shiftName = shift.shiftId === 'A' ? 'Shift A' : 'Shift BC';
      for (let i = 0; i < shift.slots.length; i++) {
        const slot = shift.slots[i];
        const empNames = slot.assignedEmployees.map(id => ALL_EMPLOYEES.find(e => e.id === id)?.name ?? id).join(', ');
        lines.push('  ' + shiftName + ' | ' + slot.startTime + '-' + slot.endTime + ' | ' + slot.requiredRole + ' x' + slot.requiredCount + ' | ' + (empNames || 'EMPTY'));
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function parseAIResponse(responseText: string): { score: number; suggestions: string[]; issues: string[] } | null {
  var cleaned = responseText;
  // Remove think blocks from qwen3
  var thinkOpen = cleaned.indexOf(String.fromCharCode(60) + 'think' + String.fromCharCode(62));
  while (thinkOpen >= 0) {
    var thinkClose = cleaned.indexOf(String.fromCharCode(60) + '/think' + String.fromCharCode(62));
    if (thinkClose >= 0) {
      cleaned = cleaned.substring(0, thinkOpen) + cleaned.substring(thinkClose + 8);
    } else {
      cleaned = cleaned.substring(0, thinkOpen);
      break;
    }
    thinkOpen = cleaned.indexOf(String.fromCharCode(60) + 'think' + String.fromCharCode(62));
  }
  // Remove markdown code blocks
  cleaned = cleaned.replace(/```json\s*/gi, '').replace(/```\s*/gi, '').trim();
  // Find JSON with score
  var jsonMatch = cleaned.match(/\{[\s\S]*"score"[\s\S]*\}/);
  if (!jsonMatch) {
    var broadMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!broadMatch) return null;
    try {
      var parsed = JSON.parse(broadMatch[0]);
      return { score: typeof parsed.score === 'number' ? parsed.score : 5, suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.map(String) : [], issues: Array.isArray(parsed.issues) ? parsed.issues.map(String) : [] };
    } catch (e) { return null; }
  }
  try {
    var parsed = JSON.parse(jsonMatch[0]);
    return { score: typeof parsed.score === 'number' ? parsed.score : 5, suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.map(String) : [], issues: Array.isArray(parsed.issues) ? parsed.issues.map(String) : [] };
  } catch (e) { return null; }
}
