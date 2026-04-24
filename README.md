# Pharmacist Schedule

A React Native (Expo) app for automatically generating and managing monthly shift schedules for pharmacy staff.

---

## Features

- **Automatic schedule generation** — greedy algorithm fills all shift slots, then rebalances to equalise hours across all employees
- **Carry-forward balancing** — tracks each employee's surplus/deficit after approval and adjusts personal targets the following month
- **BC rest rule** — any employee who works the overnight BC shift (15:00 → 08:00, 17 h) automatically gets the next day off
- **user9 lock** — user9 is always assigned to Sunday–Thursday Shift A (07:30–16:30) up to his monthly target
- **Avoid pairs** — hard constraint preventing selected employees from sharing the same shift
- **Manual edits** — any slot can be edited after generation before approval
- **Approve & persist** — approved schedules are saved to SQLite and restored on next app launch
- **Staff hours panel** — view each employee's total hours, progress toward target, and shift-by-shift breakdown with coworkers
- **PDF export** — share the monthly schedule as a formatted PDF
- **Bilingual** — full Arabic / English support with RTL layout

---

## Shift Structure

| Day | Shift A | Shift BC (15:00 → 08:00, 17 h) |
|-----|---------|-------------------------------|
| Sun – Thu | 2 people (any mix of primary / assistant) — user9 may be one | 2 primary + 1 assistant |
| Friday | 2 primary + 1 assistant | 2 primary |
| Saturday | 1 primary + 1 assistant | 2 primary |

---

## Staff

**Primary pharmacists (9):** user1, user2, user3, user4, user5, user6, user7, user8, user9

**Assistants (3):** user10, user11, user12

---

## Tech Stack

| Layer | Library |
|-------|---------|
| Framework | React Native + Expo SDK 54 |
| Language | TypeScript |
| State | Zustand |
| Database | expo-sqlite (SQLite with migrations) |
| Navigation | React Navigation (bottom tabs) |
| PDF | expo-print + expo-sharing |
| i18n | react-i18next |

---

## Project Structure

```
src/
├── algo/
│   ├── algorithm.ts        # Schedule generation & rebalance logic
│   └── constraints.ts      # Shift slot helpers
├── constants/
│   ├── employees.ts        # Default employee list
│   └── shifts.ts           # Shift templates & hour calculations
├── db/
│   ├── init.ts             # Database initialisation & migrations
│   ├── schema.ts           # CREATE TABLE statements
│   └── repositories/
│       ├── scheduleRepo.ts
│       ├── employeeRepo.ts
│       ├── avoidRepo.ts
│       └── balanceRepo.ts  # Carry-forward tracking
├── screens/
│   ├── HomeScreen.tsx      # Month/year picker, generate button
│   ├── ScheduleScreen.tsx  # Calendar & list view, edit, approve
│   └── SettingsScreen.tsx  # Employee management
├── stores/
│   ├── scheduleStore.ts
│   ├── employeeStore.ts
│   ├── avoidStore.ts
│   └── settingsStore.ts
├── types/
│   └── index.ts
└── i18n/                   # EN / AR translation files
```

---

## Algorithm

1. **Phase 1 – user9 lock**: assign user9 to every Sun–Thu Shift A slot 0, capped at his monthly target.
2. **Phase 2 – BC fill**: iterate days chronologically, fill BC slots with the employees most behind their personal target, respecting the BC rest rule and avoid pairs.
3. **Phase 3 – Shift A fill**: same approach for remaining Shift A slots.
4. **Phase 4 – Rebalance**: swap assignments between the most-overworked and most-underworked employees (by role group) until the gap is ≤ 9 h or no valid swap exists.

### Carry-forward (cross-month fairness)

On approval the app records `actual hours − target` per employee. The next generation uses each employee's **personal target** = `global target − last month surplus`, so someone who worked 8 h over this month gets an 8 h lower target next month and is deprioritised in assignment order.

---

## Getting Started

```bash
# Install dependencies
npm install

# Start Expo dev server
npx expo start

# Run on Android
npx expo run:android

# Run on iOS
npx expo run:ios
```

Requires Node 18+ and Expo CLI.

---

## Database Migrations

Migrations run automatically on app launch inside `initDatabase()`. New tables and columns are added safely without wiping existing data. The exception is the `shift_slots` table — if it was created before the `'any'` role was added, it is dropped and recreated (schedule data is regenerated anyway before approval).
