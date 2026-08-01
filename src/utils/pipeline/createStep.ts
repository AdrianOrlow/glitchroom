import { DEFAULT_STEP_PARAMS } from "@/constants/pipeline";
import type { OpKind, PipelineStep } from "@/types/pipeline";
import { pipelineStepSchema } from "./pipelineSchema";

export const createStepId = (
  steps: readonly PipelineStep[],
  kind: OpKind,
): string => {
  const taken = new Set(steps.map((step) => step.id));
  let index = 1;

  while (taken.has(`${kind}-${index}`)) {
    index += 1;
  }

  return `${kind}-${index}`;
};

export const createStep = (
  steps: readonly PipelineStep[],
  kind: OpKind,
): PipelineStep =>
  pipelineStepSchema.parse({
    id: createStepId(steps, kind),
    kind,
    enabled: true,
    params: DEFAULT_STEP_PARAMS[kind],
  });
