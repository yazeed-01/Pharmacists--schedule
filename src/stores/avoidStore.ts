import { create } from 'zustand';
import { AvoidPair, getAllAvoidPairs, insertAvoidPair, deleteAvoidPair } from '../db/repositories/avoidRepo';

interface AvoidState {
  pairs: AvoidPair[];
  load: () => void;
  addPair: (empA: string, empB: string) => void;
  removePair: (id: string) => void;
}

export const useAvoidStore = create<AvoidState>((set, get) => ({
  pairs: [],
  load: () => set({ pairs: getAllAvoidPairs() }),
  addPair: (empA, empB) => {
    const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    insertAvoidPair({ id, empA, empB });
    set({ pairs: getAllAvoidPairs() });
  },
  removePair: (id) => {
    deleteAvoidPair(id);
    set({ pairs: getAllAvoidPairs() });
  },
}));
