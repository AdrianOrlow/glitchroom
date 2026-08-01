import type { ScanRange } from "@/types/jpeg";
import type { Mask, MaskPlan } from "@/types/mask";
import type {
  Pipeline,
  PipelineNote,
  PipelineRunResult,
  PipelineStep,
} from "@/types/pipeline";
import type { Rng } from "@/types/random";
import {
  isCoefficientStep,
  mutateCoefficientStep,
} from "@/utils/jpeg/coefficients/mutateCoefficientStep";
import {
  isReferenceStreamStep,
  mutateReferenceStreamStep,
} from "@/utils/jpeg/coefficients/mutateReferenceStreamStep";
import { REFERENCE_WIDTH } from "@/utils/jpeg/coefficients/referenceGrid";
import { findScanRange } from "@/utils/jpeg/findScanRange";
import { mutateBytes } from "@/utils/jpeg/mutateBytes";
import { parseJpegHeaders } from "@/utils/jpeg/parseJpegHeaders";
import { scanSegments } from "@/utils/jpeg/scanSegments";
import {
  duplicateBlock,
  interleaveRanges,
  reverseRange,
} from "@/utils/jpeg/structuralOps";
import { rewriteJpegCoefficients } from "@/utils/jpeg/transcodeRestartInterval";
import { createRng } from "@/utils/random/createRng";

const toMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const applyStep = (
  bytes: Uint8Array,
  step: PipelineStep,
  rng: Rng,
  scan: ScanRange,
  restartBandsPerRow?: number,
): Uint8Array => {
  switch (step.kind) {
    case "jpeg.byteMutation":
      return mutateBytes(bytes, step.params, rng, scan).bytes;
    case "jpeg.reverse":
      return reverseRange(bytes, step.params, scan).bytes;
    case "jpeg.duplicate":
      return duplicateBlock(bytes, step.params, scan).bytes;
    case "jpeg.interleave":
      return interleaveRanges(bytes, step.params, scan, restartBandsPerRow)
        .bytes;
    default:
      throw new Error(
        `Step "${step.kind}" belongs to the RAW path and cannot mutate a JPEG.`,
      );
  }
};

const isCoefficientGroupStep = (
  step: PipelineStep,
  useReferenceSpace: boolean,
): boolean =>
  step.kind === "jpeg.restart" ||
  isCoefficientStep(step) ||
  (useReferenceSpace && isReferenceStreamStep(step));

class CoefficientStepError extends Error {
  readonly stepId: string;

  constructor(stepId: string, cause: unknown) {
    super(toMessage(cause));
    this.stepId = stepId;
  }
}

type ResolveMasks = (step: PipelineStep) => readonly Mask[];

const NO_MASKS: readonly Mask[] = [];

const createMaskResolver = (plan: MaskPlan | undefined): ResolveMasks => {
  if (plan === undefined || plan.masks.length === 0) {
    return () => NO_MASKS;
  }

  const byId = new Map(plan.masks.map((mask) => [mask.id, mask]));
  const global = plan.masks.filter((mask) => mask.appliesToAllSteps);

  return (step) => {
    const own = byId.get(plan.stepMasks[step.id] ?? "");

    if (own === undefined || own.appliesToAllSteps) {
      return global;
    }

    return [...global, own];
  };
};

const applyCoefficientGroup = (
  bytes: Uint8Array,
  steps: readonly PipelineStep[],
  rng: Rng,
  useReferenceSpace: boolean,
  resolveMasks: ResolveMasks,
): Uint8Array => {
  let bandsPerRow: number | undefined;

  for (const step of steps) {
    if (step.kind === "jpeg.restart") {
      bandsPerRow = step.params.bandsPerRow;
    }
  }

  return rewriteJpegCoefficients(bytes, {
    bandsPerRow,
    mutate: (decoded, headers) => {
      for (const step of steps) {
        try {
          if (isCoefficientStep(step)) {
            mutateCoefficientStep(decoded, headers, step, resolveMasks(step));
          } else if (useReferenceSpace && isReferenceStreamStep(step)) {
            mutateReferenceStreamStep(
              decoded,
              step,
              rng.fork(step.id),
              resolveMasks(step),
            );
          }
        } catch (error) {
          throw new CoefficientStepError(step.id, error);
        }
      }
    },
  });
};

export const applyJpegPipeline = (
  source: Uint8Array,
  pipeline: Pipeline,
  maskPlan?: MaskPlan,
): PipelineRunResult => {
  const rng = createRng(pipeline.seed);
  const notes: PipelineNote[] = [];
  const resolveMasks = createMaskResolver(maskPlan);

  let bytes: Uint8Array = Uint8Array.from(source);
  let scan = findScanRange(bytes);
  let restartBandsPerRow: number | undefined;
  const sourceStructure = scanSegments(bytes);
  const sourceHeaders = parseJpegHeaders(bytes, sourceStructure);
  const useReferenceSpace =
    sourceHeaders.baseline && sourceHeaders.frame.width >= REFERENCE_WIDTH;

  for (let index = 0; index < pipeline.steps.length; index += 1) {
    const step = pipeline.steps[index];

    if (!step.enabled) {
      continue;
    }

    if (isCoefficientGroupStep(step, useReferenceSpace)) {
      const group = [step];

      while (index + 1 < pipeline.steps.length) {
        const next = pipeline.steps[index + 1];

        if (!next.enabled) {
          index += 1;
          continue;
        }

        if (!isCoefficientGroupStep(next, useReferenceSpace)) {
          break;
        }

        group.push(next);
        index += 1;
      }

      try {
        bytes = applyCoefficientGroup(
          bytes,
          group,
          rng,
          useReferenceSpace,
          resolveMasks,
        );
        scan = findScanRange(bytes);
        restartBandsPerRow = group.reduce<number | undefined>(
          (current, groupedStep) =>
            groupedStep.kind === "jpeg.restart"
              ? groupedStep.params.bandsPerRow
              : current,
          restartBandsPerRow,
        );
      } catch (error) {
        const stepId =
          error instanceof CoefficientStepError ? error.stepId : group[0].id;
        notes.push({
          stepId,
          level: "error",
          message: toMessage(error),
        });
        return { bytes, notes, failedStepId: stepId };
      }

      continue;
    }

    if (resolveMasks(step).length > 0) {
      notes.push({
        stepId: step.id,
        level: "info",
        message:
          "Region ignored: this file takes the raw byte path, where an offset in the entropy stream has no fixed place on the page. The whole scan is in range.",
      });
    }

    const lengthBefore = bytes.length;

    try {
      bytes = applyStep(
        bytes,
        step,
        rng.fork(step.id),
        scan,
        restartBandsPerRow,
      );
    } catch (error) {
      notes.push({
        stepId: step.id,
        level: "error",
        message: toMessage(error),
      });

      return { bytes, notes, failedStepId: step.id };
    }

    if (bytes.length !== lengthBefore) {
      scan = findScanRange(bytes);
    }
  }

  return { bytes, notes };
};
