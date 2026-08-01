import type { OpKind, PipelineStep } from "@/types/pipeline";
import { createRng } from "@/utils/random/createRng";
import { createSeed } from "@/utils/random/createSeed";
import { createStep } from "./createStep";
import { pipelineStepSchema } from "./pipelineSchema";

type Rng = () => number;

const createUnpredictableRng = (): Rng => {
  const rng = createRng(createSeed());
  return rng.nextFloat;
};

const integer = (rng: Rng, min: number, max: number): number =>
  Math.floor(rng() * (max - min + 1)) + min;

const number = (rng: Rng, min: number, max: number): number =>
  min + rng() * (max - min);

const pick = <TValue>(rng: Rng, values: readonly TValue[]): TValue =>
  values[Math.min(values.length - 1, Math.floor(rng() * values.length))];

const orderedPercentRange = (rng: Rng): [number, number] => {
  const start = integer(rng, 0, 80);
  return [start, integer(rng, start + 5, 100)];
};

const orderedUnitRange = (rng: Rng): [number, number] => {
  const start = number(rng, 0, 0.75);
  return [start, number(rng, start + 0.05, 1)];
};

const shuffled = <TValue>(values: readonly TValue[], rng: Rng): TValue[] => {
  const result = [...values];

  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = integer(rng, 0, index);
    [result[index], result[target]] = [result[target], result[index]];
  }

  return result;
};

const randomParams = (kind: OpKind, rng: Rng): unknown => {
  const percentRange = () => orderedPercentRange(rng);
  const unitRange = () => orderedUnitRange(rng);

  switch (kind) {
    case "jpeg.restart":
      return { bandsPerRow: integer(rng, 2, 64) };
    case "jpeg.byteMutation": {
      const [rangeStart, rangeEnd] = percentRange();
      return {
        events: integer(rng, 1, 24),
        burst: integer(rng, 1, 8),
        rangeStart,
        rangeEnd,
        mode: pick(rng, ["replace", "xor", "shift"] as const),
        amount: integer(rng, 1, 255),
      };
    }
    case "jpeg.reverse": {
      const [rangeStart, rangeEnd] = percentRange();
      return { rangeStart, rangeEnd };
    }
    case "jpeg.duplicate":
      return {
        sourceStart: integer(rng, 0, 85),
        length: integer(rng, 2, 20),
        targetStart: integer(rng, 0, 90),
      };
    case "jpeg.interleave":
      return {
        firstStart: integer(rng, 0, 70),
        secondStart: integer(rng, 20, 90),
        length: integer(rng, 2, 20),
        chunks: integer(rng, 2, 32),
      };
    case "bayer.phaseRoll":
      return {
        axis: pick(rng, ["x", "y"] as const),
        amount: pick(rng, [-7, -5, -3, -1, 1, 3, 5, 7] as const),
      };
    case "bayer.swapGreens":
      return {};
    case "bayer.bitMaskXor":
      return { bit: integer(rng, 0, 15), density: number(rng, 0.05, 0.8) };
    case "bayer.rowShear":
      return {
        everyK: integer(rng, 1, 32),
        amount: integer(rng, -64, 64),
      };
    case "bayer.channelScramble":
      return {
        permutation: shuffled([0, 1, 2, 3] as const, rng),
      };
    case "block.dcDrift":
      return {
        position: number(rng, 0.05, 0.95),
        amount: number(rng, -96, 96),
        restartFraction: number(rng, 0, 4),
      };
    case "block.frequencyTruncate": {
      const [start, end] = unitRange();
      return {
        start,
        end,
        cutoff: number(rng, 0.05, 0.9),
        direction: pick(rng, ["above", "below"] as const),
      };
    }
    case "block.exchangeAc": {
      const [start, end] = unitRange();
      const [frequencyStart, frequencyEnd] = unitRange();
      return {
        start,
        end,
        blockOffset: number(rng, 0.01, 0.5),
        frequencyStart,
        frequencyEnd,
      };
    }
    case "block.rearrange":
      return {
        segment: number(rng, 0.05, 0.9),
        source: number(rng, 0, 0.9),
        target: number(rng, 0, 0.9),
        length: number(rng, 0.02, 0.35),
        mode: pick(rng, ["duplicate", "swap"] as const),
        restartFraction: number(rng, 0, 4),
      };
    case "block.xor": {
      const [start, end] = unitRange();
      const [frequencyStart, frequencyEnd] = unitRange();
      return {
        start,
        end,
        mask: integer(rng, 1, 65_535),
        frequencyStart,
        frequencyEnd,
      };
    }
    case "block.rotate": {
      const [start, end] = unitRange();
      return { start, end, amount: number(rng, -0.8, 0.8) };
    }
    case "block.quantMismatch":
      return {
        strength: number(rng, 0.1, 6),
        radialBias: number(rng, -0.75, 5),
      };
  }
};

export const randomizePipelineSteps = (
  availableKinds: readonly OpKind[],
  rng: Rng = createUnpredictableRng(),
): PipelineStep[] => {
  if (availableKinds.length === 0) {
    return [];
  }

  const maximum = Math.min(6, availableKinds.length);
  const minimum = Math.min(2, maximum);
  const count = integer(rng, minimum, maximum);

  return shuffled(availableKinds, rng)
    .slice(0, count)
    .reduce<PipelineStep[]>((steps, kind) => {
      const base = createStep(steps, kind);
      const randomized = pipelineStepSchema.parse({
        ...base,
        params: randomParams(kind, rng),
      });

      return [...steps, randomized];
    }, []);
};

export const randomizePipelineValues = (
  steps: readonly PipelineStep[],
  rng: Rng = createUnpredictableRng(),
): PipelineStep[] =>
  steps.map((step) =>
    pipelineStepSchema.parse({
      ...step,
      params: randomParams(step.kind, rng),
    }),
  );
