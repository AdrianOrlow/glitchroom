import { create } from "zustand";
import type { Mask, MaskPlan } from "@/types/mask";
import { clampMask, createMask } from "@/utils/mask/createMask";

export interface MaskState extends MaskPlan {
  masks: Mask[];
  stepMasks: Record<string, string>;
  addMask: () => string;
  updateMask: (id: string, patch: Partial<Mask>) => void;
  removeMask: (id: string) => void;
  setStepMask: (stepId: string, maskId: string | undefined) => void;
  clearMasks: () => void;
}

export const useMaskStore = create<MaskState>()((set, get) => ({
  masks: [],
  stepMasks: {},

  addMask: () => {
    const mask = createMask(get().masks);

    set((state) => ({ masks: [...state.masks, mask] }));

    return mask.id;
  },

  updateMask: (id, patch) =>
    set((state) => ({
      masks: state.masks.map((mask) =>
        mask.id === id ? clampMask({ ...mask, ...patch }) : mask,
      ),
    })),

  removeMask: (id) =>
    set((state) => {
      const stepMasks = Object.fromEntries(
        Object.entries(state.stepMasks).filter(([, maskId]) => maskId !== id),
      );

      return { masks: state.masks.filter((mask) => mask.id !== id), stepMasks };
    }),

  setStepMask: (stepId, maskId) =>
    set((state) => {
      const stepMasks = { ...state.stepMasks };

      if (maskId === undefined) {
        delete stepMasks[stepId];
      } else {
        stepMasks[stepId] = maskId;
      }

      return { stepMasks };
    }),

  clearMasks: () => set({ masks: [], stepMasks: {} }),
}));
