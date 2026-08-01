import type { z } from "zod";
import type {
  byteMutationModeSchema,
  demosaicAlgorithmSchema,
  pipelineSchema,
  pipelineStepSchema,
  presetSchema,
} from "@/utils/pipeline/pipelineSchema";

export type ByteMutationMode = z.infer<typeof byteMutationModeSchema>;
export type DemosaicAlgorithm = z.infer<typeof demosaicAlgorithmSchema>;
export type PipelineStep = z.infer<typeof pipelineStepSchema>;
export type Pipeline = z.infer<typeof pipelineSchema>;
export type Preset = z.infer<typeof presetSchema>;

export type OpKind = PipelineStep["kind"];

export type PipelineSource = Pipeline["source"];
export type PipelineEngine = NonNullable<Pipeline["engine"]>;

export type StepOfKind<TKind extends OpKind> = Extract<
  PipelineStep,
  { kind: TKind }
>;

export type ParamsOfKind<TKind extends OpKind> = StepOfKind<TKind>["params"];

export interface PipelineNote {
  stepId: string;
  level: "info" | "error";
  message: string;
}

export interface PipelineRunResult {
  bytes: Uint8Array;
  notes: PipelineNote[];
  failedStepId?: string;
}
