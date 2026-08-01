import { create } from "zustand";
import { createEmptyPipeline, OP_KINDS_BY_SOURCE } from "@/constants/pipeline";
import type { OpKind, Pipeline, PipelineStep } from "@/types/pipeline";
import { createStep, createStepId } from "@/utils/pipeline/createStep";
import { pipelineStepSchema } from "@/utils/pipeline/pipelineSchema";
import {
  randomizePipelineSteps,
  randomizePipelineValues,
} from "@/utils/pipeline/randomizePipelineSteps";
import { createSeed } from "@/utils/random/createSeed";

export interface PipelineState {
  pipeline: Pipeline;
  addStep: (kind: OpKind) => void;
  removeStep: (id: string) => void;
  duplicateStep: (id: string) => void;
  toggleStep: (id: string) => void;
  moveStep: (fromIndex: number, toIndex: number) => void;
  updateStepParams: (id: string, patch: Record<string, unknown>) => void;
  setSeed: (seed: string) => void;
  randomizeSeed: () => void;
  randomizePipeline: () => void;
  randomizePipelineValues: () => void;
  randomizeStepValues: (id: string) => void;
  restoreOriginal: () => void;
  replacePipeline: (pipeline: Pipeline) => void;
}

const withSteps = (pipeline: Pipeline, steps: PipelineStep[]): Pipeline => ({
  ...pipeline,
  steps,
});

const initialPipeline = createEmptyPipeline("jpeg");

export const usePipelineStore = create<PipelineState>()((set) => ({
  pipeline: initialPipeline,

  addStep: (kind) =>
    set((state) => ({
      pipeline: withSteps(state.pipeline, [
        ...state.pipeline.steps,
        createStep(state.pipeline.steps, kind),
      ]),
    })),

  removeStep: (id) =>
    set((state) => ({
      pipeline: withSteps(
        state.pipeline,
        state.pipeline.steps.filter((step) => step.id !== id),
      ),
    })),

  duplicateStep: (id) =>
    set((state) => {
      const index = state.pipeline.steps.findIndex((step) => step.id === id);

      if (index < 0) {
        return state;
      }

      const original = state.pipeline.steps[index];
      const copy = {
        ...original,
        id: createStepId(state.pipeline.steps, original.kind),
      };

      const steps = [...state.pipeline.steps];
      steps.splice(index + 1, 0, copy);

      return { pipeline: withSteps(state.pipeline, steps) };
    }),

  toggleStep: (id) =>
    set((state) => ({
      pipeline: withSteps(
        state.pipeline,
        state.pipeline.steps.map((step) =>
          step.id === id ? { ...step, enabled: !step.enabled } : step,
        ),
      ),
    })),

  moveStep: (fromIndex, toIndex) =>
    set((state) => {
      const steps = [...state.pipeline.steps];

      if (
        fromIndex < 0 ||
        fromIndex >= steps.length ||
        toIndex < 0 ||
        toIndex >= steps.length ||
        fromIndex === toIndex
      ) {
        return state;
      }

      const [moved] = steps.splice(fromIndex, 1);
      steps.splice(toIndex, 0, moved);

      return { pipeline: withSteps(state.pipeline, steps) };
    }),

  updateStepParams: (id, patch) =>
    set((state) => ({
      pipeline: withSteps(
        state.pipeline,
        state.pipeline.steps.map((step) => {
          if (step.id !== id) {
            return step;
          }

          const parsed = pipelineStepSchema.safeParse({
            ...step,
            params: { ...step.params, ...patch },
          });

          return parsed.success ? parsed.data : step;
        }),
      ),
    })),

  setSeed: (seed) =>
    set((state) => ({ pipeline: { ...state.pipeline, seed } })),

  randomizeSeed: () =>
    set((state) => ({ pipeline: { ...state.pipeline, seed: createSeed() } })),

  randomizePipeline: () =>
    set((state) => ({
      pipeline: withSteps(
        state.pipeline,
        randomizePipelineSteps(OP_KINDS_BY_SOURCE[state.pipeline.source]),
      ),
    })),

  randomizePipelineValues: () =>
    set((state) => ({
      pipeline: withSteps(
        state.pipeline,
        randomizePipelineValues(state.pipeline.steps),
      ),
    })),

  randomizeStepValues: (id) =>
    set((state) => ({
      pipeline: withSteps(
        state.pipeline,
        state.pipeline.steps.map((step) =>
          step.id === id ? randomizePipelineValues([step])[0] : step,
        ),
      ),
    })),

  restoreOriginal: () =>
    set((state) => {
      const restored = createEmptyPipeline(state.pipeline.source);
      const pipeline: Pipeline = {
        ...restored,
        seed: state.pipeline.seed,
      };

      return { pipeline };
    }),

  replacePipeline: (pipeline) => set({ pipeline }),
}));
