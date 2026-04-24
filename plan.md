Act as an Expert React Native Developer and Algorithm Specialist. I am building a pharmacist scheduling app. 

I need the complete TypeScript Data Models, Zustand State Management, the core Scheduling Algorithm, and a new Leave/Shift Swapping Workflow.

### 1. Entities & Staff
- Primary Pharmacists: user1, user2, user3, user4, user5, user6, user7, user8, user9.
- Assistants: user10, user11, user12.

### 2. Core Constraints
- **BC Rest Rule:** Any employee who works a BC shift (03:00 PM – 08:00 AM next day, 17h overnight) must have the following day completely off — they cannot be assigned to any shift the next day.
- **Dynamic Target Hours:** `targetMonthlyHours` is a dynamic INPUT (e.g., 176). The algorithm balances shifts so everyone hits this target.
- **user9's Lock:** "user9" MUST be assigned to the Sunday-Thursday Shift A (07:30 AM - 04:30 PM).

### 3. Simplified Shift Structure (The "Container" Approach)
All assigned staff for a shift are in the same pharmacy.
**Sunday to Thursday:**
- **Shift A (2 Primary Pharmacists):** 1 works 07:30 AM-04:30 PM (user9), 1 works 08:00 AM-05:00 PM.
- **Shift BC (2 Primary Pharmacists + 1 Assistant):** All work 03:00 PM - 08:00 AM (next day) = 17 hours.

**Friday:**
- **Shift A (2 Primary Pharmacists + 1 Assistant):** 1 Primary works 07:30 AM-03:30 PM. 1 Primary + 1 Assistant work 08:00 AM-03:00 PM.
- **Shift BC (2 Primary Pharmacists):** Both work 03:00 PM - 08:00 AM (next day) = 17 hours.

**Saturday:**
- **Shift A (1 Primary Pharmacist + 1 Assistant):** 1 Primary works 07:30 AM-03:30 PM. 1 Assistant works 08:00 AM-03:00 PM.
- **Shift BC (2 Primary Pharmacists):** Both work 03:00 PM - 08:00 AM (next day) = 17 hours.

### 4. NEW: Leave & Shift Swapping Mechanism (CRITICAL)
I need a workflow to handle sudden holiday/leave requests for an already generated schedule.
- When an employee requests a day off on a scheduled shift, the system must NOT just leave the slot empty.
- **The Swap Algorithm (`findSubstitute`):**
  1. Find all available substitutes who: share the same role (Primary or Assistant), are NOT already working on that date, and have not exceeded the `targetMonthlyHours`.
  2. The system sends a `SwapRequest` (Status: PENDING) to the first eligible substitute.
  3. **Rejection Handling:** If Substitute 1 rejects the swap, the system automatically finds the next eligible substitute and sends the request to them, and so on.
  4. **Acceptance:** If accepted, the schedule state updates automatically, removing the original employee from that slot and adding the substitute.

### Your Tasks:
1. **TypeScript Interfaces:** Define `ShiftContainer`, `Employee`, `Schedule`, and the new `SwapRequest` (with status PENDING, ACCEPTED, REJECTED, EXPIRED).
2. **Scheduling & Swap Logic (Zustand):** - Write the `generateSchedule` algorithm.
   - Write a `requestSwap(date, originalEmployeeId)` function.
   - Write a `handleSwapResponse(swapRequestId, isAccepted)` function that handles the rejection cascade logic (finding the next person if rejected).
3. **React Native UI:** - A component to render the Daily Shifts (Cards for Shift A and BC with specific times).
   - A "Swap Requests" notification screen where an employee can Accept or Reject a shift replacement request.
4. **Support language:** Arabic and English.
5. **Export:** export schedule to Pdf
6. **Generation:** can make generation many times until it approve   
7. **Statgy**: can make Algo that make or use AI API find the best way 