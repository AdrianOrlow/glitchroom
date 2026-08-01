import {
  assumedMcusPerLine,
  REFERENCE_WIDTH,
} from "@/utils/jpeg/resolveRestartInterval";
import { PIPELINE_VERSION } from "./pipelineSchema";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const liftRestartStep = (
  params: Record<string, unknown>,
  referenceWidth: number,
): Record<string, unknown> => {
  const intervalMcu = params.intervalMcu;

  if (typeof intervalMcu !== "number" || intervalMcu <= 0) {
    return { bandsPerRow: 0 };
  }

  const bandsPerRow = assumedMcusPerLine(referenceWidth) / intervalMcu;

  return { bandsPerRow: Math.min(Math.max(bandsPerRow, 0), 128) };
};

const liftPipelineToV2 = (
  pipeline: Record<string, unknown>,
  referenceWidth: number,
): Record<string, unknown> => {
  const steps = Array.isArray(pipeline.steps) ? pipeline.steps : [];

  return {
    ...pipeline,
    version: 2,
    steps: steps.map((step) => {
      if (!isRecord(step) || step.kind !== "jpeg.restart") {
        return step;
      }

      return {
        ...step,
        params: liftRestartStep(
          isRecord(step.params) ? step.params : {},
          referenceWidth,
        ),
      };
    }),
  };
};

const normalizeCurrentRecipe = (
  pipeline: Record<string, unknown>,
): Record<string, unknown> => {
  const steps = Array.isArray(pipeline.steps) ? pipeline.steps : [];
  const normalizedBlockSettings = isRecord(pipeline.blockSettings)
    ? { blockSettings: { ...pipeline.blockSettings, detailPreservation: 0 } }
    : {};

  return {
    ...pipeline,
    ...normalizedBlockSettings,
    steps: steps.map((step) => {
      if (!isRecord(step) || !isRecord(step.params)) {
        return step;
      }

      if (
        step.kind === "jpeg.byteMutation" &&
        typeof step.params.density === "number" &&
        typeof step.params.events !== "number"
      ) {
        const { density, ...params } = step.params;
        const events = Math.min(
          64,
          Math.max(0, Math.round(Math.sqrt(Math.max(0, density)) * 180)),
        );

        return { ...step, params: { ...params, events, burst: 1 } };
      }

      if (
        step.kind === "jpeg.interleave" &&
        typeof step.params.chunkBytes === "number" &&
        typeof step.params.chunks !== "number"
      ) {
        const { chunkBytes: _chunkBytes, ...params } = step.params;
        return { ...step, params: { ...params, chunks: 8 } };
      }

      return step;
    }),
  };
};

export const migratePipeline = (
  pipeline: unknown,
  referenceWidth: number = REFERENCE_WIDTH,
): unknown => {
  if (!isRecord(pipeline)) {
    return pipeline;
  }

  let current = pipeline;

  if (current.version === 1) {
    current = liftPipelineToV2(current, referenceWidth);
  }

  return current.version === PIPELINE_VERSION
    ? normalizeCurrentRecipe(current)
    : pipeline;
};

export const migratePreset = (preset: unknown): unknown => {
  if (!isRecord(preset)) {
    return preset;
  }

  const referenceWidth =
    typeof preset.referenceWidth === "number"
      ? preset.referenceWidth
      : REFERENCE_WIDTH;

  return {
    ...preset,
    pipeline: migratePipeline(preset.pipeline, referenceWidth),
  };
};
