import { create } from 'zustand';
import { SwapRequest, ScheduleMonth, ShiftId } from '../types';
import { createSwapRequest, updateSwapStatus, getPendingSwapRequests, getAllSwapRequests } from '../db/repositories/swapRepo';
import { findBestSwaps } from '../algo/substitute';
import { ALL_EMPLOYEES } from '../constants/employees';
import { getAllEmployees } from '../db/repositories/employeeRepo';

function getEmployees() {
  try {
    const e = getAllEmployees();
    return e.length > 0 ? e : ALL_EMPLOYEES;
  } catch {
    return ALL_EMPLOYEES;
  }
}

interface SwapState {
  pendingRequests: SwapRequest[];
  allRequests: SwapRequest[];
  currentUser: string;

  setCurrentUser: (userId: string) => void;

  /**
   * Employee A (originalEmployeeId) wants day X (date) off.
   * Finds employee B who is free on day X and works on some day Y where A is free.
   * Creates a PENDING swap request sent to B.
   * Returns null if no valid swap candidate exists.
   */
  requestSwap: (
    scheduleId: string,
    date: string,
    shiftId: ShiftId,
    slotIndex: number,
    originalEmployeeId: string,
    scheduleDays: ScheduleMonth['days']
  ) => SwapRequest | null;

  /**
   * B accepts → schedule updated:
   *   Day X: B works A's slot, A is removed
   *   Day Y: A works B's slot, B is removed
   * B rejects → system tries next best candidate, or marks EXPIRED.
   */
  handleSwapResponse: (
    swapRequestId: string,
    isAccepted: boolean,
    schedule: ScheduleMonth
  ) => { updatedSchedule?: ScheduleMonth; newSwapRequest?: SwapRequest; expired?: boolean };

  loadPendingRequests: (scheduleId: string, userId: string) => void;
  loadAllRequests: (scheduleId: string) => void;
}

export const useSwapStore = create<SwapState>((set, get) => ({
  pendingRequests: [],
  allRequests: [],
  currentUser: 'user1',

  setCurrentUser: (userId) => set({ currentUser: userId }),

  requestSwap: (scheduleId, date, shiftId, slotIndex, originalEmployeeId, scheduleDays) => {
    const { allRequests, currentUser } = get();

    const candidates = findBestSwaps(
      getEmployees(),
      scheduleDays,
      date,
      shiftId,
      slotIndex,
      originalEmployeeId
    );

    if (candidates.length === 0) return null;

    const best = candidates[0];
    const swap = createSwapRequest(
      scheduleId, date, shiftId, slotIndex,
      originalEmployeeId, best.substituteId,
      best.substituteDate, best.substituteShiftId, best.substituteSlotIndex
    );

    set(s => ({
      allRequests: [...s.allRequests, swap],
      pendingRequests: swap.substituteEmployeeId === currentUser
        ? [...s.pendingRequests, swap]
        : s.pendingRequests,
    }));

    return swap;
  },

  handleSwapResponse: (swapRequestId, isAccepted, schedule) => {
    const { allRequests, currentUser } = get();
    const swapReq = allRequests.find(r => r.id === swapRequestId);
    if (!swapReq) return {};

    const updatedSchedule: ScheduleMonth = JSON.parse(JSON.stringify(schedule));

    if (isAccepted) {
      updateSwapStatus(swapRequestId, 'ACCEPTED');

      // Day X: remove A, add B
      swapEmployeeInSlot(
        updatedSchedule,
        swapReq.date, swapReq.shiftId, swapReq.slotIndex,
        swapReq.originalEmployeeId, swapReq.substituteEmployeeId
      );

      // Day Y: remove B, add A
      swapEmployeeInSlot(
        updatedSchedule,
        swapReq.substituteDate, swapReq.substituteShiftId, swapReq.substituteSlotIndex,
        swapReq.substituteEmployeeId, swapReq.originalEmployeeId
      );

      const updatedRequests = allRequests.map(r =>
        r.id === swapRequestId ? { ...r, status: 'ACCEPTED' as const } : r
      );
      set({
        allRequests: updatedRequests,
        pendingRequests: updatedRequests.filter(r => r.status === 'PENDING'),
      });

      return { updatedSchedule };
    } else {
      updateSwapStatus(swapRequestId, 'REJECTED');

      // Find next best candidate, skipping already-contacted substitutes
      const alreadyContacted = new Set(
        allRequests
          .filter(r =>
            r.date === swapReq.date &&
            r.shiftId === swapReq.shiftId &&
            r.slotIndex === swapReq.slotIndex &&
            r.originalEmployeeId === swapReq.originalEmployeeId
          )
          .map(r => r.substituteEmployeeId)
      );

      const candidates = findBestSwaps(
        ALL_EMPLOYEES,
        schedule.days,
        swapReq.date,
        swapReq.shiftId,
        swapReq.slotIndex,
        swapReq.originalEmployeeId
      ).filter(c => !alreadyContacted.has(c.substituteId));

      const updatedRequests = allRequests.map(r =>
        r.id === swapRequestId ? { ...r, status: 'REJECTED' as const } : r
      );

      if (candidates.length > 0) {
        const next = candidates[0];
        const newSwap = createSwapRequest(
          swapReq.scheduleId, swapReq.date, swapReq.shiftId, swapReq.slotIndex,
          swapReq.originalEmployeeId, next.substituteId,
          next.substituteDate, next.substituteShiftId, next.substituteSlotIndex
        );

        set({
          allRequests: [...updatedRequests, newSwap],
          pendingRequests: [...updatedRequests, newSwap].filter(r => r.status === 'PENDING' && r.substituteEmployeeId === currentUser),
        });

        return { newSwapRequest: newSwap };
      } else {
        updateSwapStatus(swapRequestId, 'EXPIRED');
        const finalRequests = allRequests.map(r =>
          r.id === swapRequestId ? { ...r, status: 'EXPIRED' as const } : r
        );
        set({
          allRequests: finalRequests,
          pendingRequests: finalRequests.filter(r => r.status === 'PENDING' && r.substituteEmployeeId === currentUser),
        });
        return { expired: true };
      }
    }
  },

  loadPendingRequests: (_scheduleId, userId) => {
    const requests = getPendingSwapRequests(userId);
    set({ pendingRequests: requests });
  },

  loadAllRequests: (scheduleId) => {
    const requests = getAllSwapRequests(scheduleId);
    set({ allRequests: requests });
  },
}));

function swapEmployeeInSlot(
  schedule: ScheduleMonth,
  date: string,
  shiftId: ShiftId,
  slotIndex: number,
  removeId: string,
  addId: string
): void {
  const day = schedule.days.find(d => d.date === date);
  if (!day) return;
  const shift = day.shifts.find(s => s.shiftId === shiftId);
  if (!shift || !shift.slots[slotIndex]) return;
  const slot = shift.slots[slotIndex];
  slot.assignedEmployees = slot.assignedEmployees.filter(id => id !== removeId);
  if (!slot.assignedEmployees.includes(addId)) {
    slot.assignedEmployees.push(addId);
  }
}
