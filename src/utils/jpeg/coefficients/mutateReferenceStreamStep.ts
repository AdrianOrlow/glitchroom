import { BLOCK_SIZE } from "@/constants/jpeg";
import type { DecodedScan } from "@/types/jpeg";
import type { Mask } from "@/types/mask";
import type { PipelineStep } from "@/types/pipeline";
import type { Rng } from "@/types/random";
import { resolveWorkingCells } from "./createCellFilter";
import {
  createReferenceGrid,
  forEachBlockInCell,
  type ReferenceGrid,
  resolvePercentCell,
  transferCellCoefficients,
} from "./referenceGrid";

type ReferenceStreamStep = Extract<
  PipelineStep,
  {
    kind:
      | "jpeg.byteMutation"
      | "jpeg.reverse"
      | "jpeg.duplicate"
      | "jpeg.interleave";
  }
>;

const MIN_COEFFICIENT = -1023;
const MAX_COEFFICIENT = 1023;

const clampCoefficient = (value: number): number =>
  Math.max(MIN_COEFFICIENT, Math.min(MAX_COEFFICIENT, Math.round(value)));

const toIndex = (count: number, position: number): number =>
  Math.max(0, Math.min(count - 1, Math.floor(position * count)));

const mapCell = (
  source: ReferenceGrid,
  target: ReferenceGrid,
  cell: number,
): number => {
  const x = cell % source.columns;
  const y = Math.floor(cell / source.columns);
  const targetX = Math.min(
    target.columns - 1,
    Math.floor(((x + 0.5) * target.columns) / source.columns),
  );
  const targetY = Math.min(
    target.rows - 1,
    Math.floor(((y + 0.5) * target.rows) / source.rows),
  );

  return targetY * target.columns + targetX;
};

const applyCoefficientMutation = (
  value: number,
  replacement: number,
  amount: number,
  mode: "replace" | "xor" | "shift",
  frequency: number,
  componentIndex: number,
): number => {
  if (mode === "replace") {
    const centered = replacement - 128;
    return clampCoefficient(
      frequency === 0 ? centered * 4 : centered / (frequency + 2),
    );
  }

  if (mode === "xor") {
    const sign = value < 0 ? -1 : 1;
    return clampCoefficient(sign * (Math.abs(value) ^ amount));
  }

  const componentDirection = componentIndex === 2 ? -1 : 1;
  const scale = frequency === 0 ? 4 : 1 / Math.max(1, frequency);
  return clampCoefficient(value + amount * componentDirection * scale);
};

const mutateCells = (
  decoded: DecodedScan,
  step: Extract<ReferenceStreamStep, { kind: "jpeg.byteMutation" }>,
  rng: Rng,
  masks: readonly Mask[],
): void => {
  const canonical = createReferenceGrid(
    decoded.frame,
    decoded.frame.components[0],
  );
  const working = resolveWorkingCells(canonical, masks);
  const first = toIndex(working.length, step.params.rangeStart / 100);
  const last = Math.max(
    first + 1,
    Math.min(
      working.length,
      Math.ceil((working.length * step.params.rangeEnd) / 100),
    ),
  );
  const cells = working.slice(first, last);
  const eventCount = Math.min(
    step.params.events ??
      Math.round((step.params.density ?? 0) * canonical.cellCount),
    cells.length,
  );
  const burst = step.params.burst ?? 1;

  for (let event = 0; event < eventCount; event += 1) {
    const indexStart = Math.floor((cells.length * event) / eventCount);
    const indexEnd = Math.floor((cells.length * (event + 1)) / eventCount);
    const anchor =
      indexStart + rng.nextInt(0, Math.max(1, indexEnd - indexStart));

    for (let hit = 0; hit < burst && anchor + hit < indexEnd; hit += 1) {
      for (const [
        componentIndex,
        component,
      ] of decoded.frame.components.entries()) {
        const grid = createReferenceGrid(decoded.frame, component);
        const cell = mapCell(canonical, grid, cells[anchor + hit]);
        const eventRng = rng.fork(`${event}:${hit}:${componentIndex}`);
        const replacement = eventRng.nextByte();
        const frequencyEnd = componentIndex === 0 ? 12 : 20;

        forEachBlockInCell(grid, cell, (block) => {
          const offset = block * BLOCK_SIZE;

          for (let frequency = 0; frequency < frequencyEnd; frequency += 1) {
            const coefficient = offset + frequency;
            decoded.coefficients[componentIndex][coefficient] =
              applyCoefficientMutation(
                decoded.coefficients[componentIndex][coefficient],
                replacement,
                step.params.amount,
                step.params.mode,
                frequency,
                componentIndex,
              );
          }
        });
      }
    }
  }
};

const reverseCells = (
  decoded: DecodedScan,
  step: Extract<ReferenceStreamStep, { kind: "jpeg.reverse" }>,
  masks: readonly Mask[],
): void => {
  const canonical = createReferenceGrid(
    decoded.frame,
    decoded.frame.components[0],
  );
  const working = resolveWorkingCells(canonical, masks);
  const first = toIndex(working.length, step.params.rangeStart / 100);
  const last = Math.max(
    first,
    Math.min(
      working.length,
      Math.ceil((working.length * step.params.rangeEnd) / 100),
    ),
  );
  const cells = working.slice(first, last);

  for (const [
    componentIndex,
    component,
  ] of decoded.frame.components.entries()) {
    const grid = createReferenceGrid(decoded.frame, component);
    const snapshot = decoded.coefficients[componentIndex].slice();

    for (let offset = 0; offset < Math.floor(cells.length / 2); offset += 1) {
      const left = mapCell(canonical, grid, cells[offset]);
      const right = mapCell(canonical, grid, cells[cells.length - offset - 1]);
      transferCellCoefficients(
        decoded.coefficients[componentIndex],
        snapshot,
        grid,
        left,
        right,
        0,
        BLOCK_SIZE,
        true,
      );
    }
  }
};

const duplicateCells = (
  decoded: DecodedScan,
  step: Extract<ReferenceStreamStep, { kind: "jpeg.duplicate" }>,
  masks: readonly Mask[],
): void => {
  const canonical = createReferenceGrid(
    decoded.frame,
    decoded.frame.components[0],
  );
  const targets = resolveWorkingCells(canonical, masks);

  if (targets.length === 0) {
    return;
  }

  const source = resolvePercentCell(canonical, step.params.sourceStart);
  const target = toIndex(targets.length, step.params.targetStart / 100);
  const length = Math.min(
    Math.max(0, Math.round((targets.length * step.params.length) / 100)),
    canonical.cellCount - source,
    targets.length - target,
  );

  for (const [
    componentIndex,
    component,
  ] of decoded.frame.components.entries()) {
    const grid = createReferenceGrid(decoded.frame, component);
    const snapshot = decoded.coefficients[componentIndex].slice();

    for (let offset = 0; offset < length; offset += 1) {
      transferCellCoefficients(
        decoded.coefficients[componentIndex],
        snapshot,
        grid,
        mapCell(canonical, grid, source + offset),
        mapCell(canonical, grid, targets[target + offset]),
      );
    }
  }
};

const interleaveCells = (
  decoded: DecodedScan,
  step: Extract<ReferenceStreamStep, { kind: "jpeg.interleave" }>,
  masks: readonly Mask[],
): void => {
  const canonical = createReferenceGrid(
    decoded.frame,
    decoded.frame.components[0],
  );
  const cells = resolveWorkingCells(canonical, masks);

  if (cells.length === 0) {
    return;
  }

  const first = toIndex(cells.length, step.params.firstStart / 100);
  const second = toIndex(cells.length, step.params.secondStart / 100);
  const span = Math.min(
    Math.floor((cells.length * step.params.length) / 100),
    cells.length - first,
    cells.length - second,
    Math.abs(first - second),
  );
  const chunkSize = Math.max(1, Math.floor(span / (step.params.chunks ?? 8)));

  for (const [
    componentIndex,
    component,
  ] of decoded.frame.components.entries()) {
    const grid = createReferenceGrid(decoded.frame, component);
    const snapshot = decoded.coefficients[componentIndex].slice();
    const frequencyEnd = componentIndex === 0 ? 12 : 24;

    for (let offset = chunkSize; offset < span; offset += chunkSize * 2) {
      const chunk = Math.min(chunkSize, span - offset);

      for (let index = 0; index < chunk; index += 1) {
        transferCellCoefficients(
          decoded.coefficients[componentIndex],
          snapshot,
          grid,
          mapCell(canonical, grid, cells[first + offset + index]),
          mapCell(canonical, grid, cells[second + offset + index]),
          0,
          frequencyEnd,
          true,
        );
      }
    }
  }
};

export const mutateReferenceStreamStep = (
  decoded: DecodedScan,
  step: ReferenceStreamStep,
  rng: Rng,
  masks: readonly Mask[],
): void => {
  switch (step.kind) {
    case "jpeg.byteMutation":
      mutateCells(decoded, step, rng, masks);
      break;
    case "jpeg.reverse":
      reverseCells(decoded, step, masks);
      break;
    case "jpeg.duplicate":
      duplicateCells(decoded, step, masks);
      break;
    case "jpeg.interleave":
      interleaveCells(decoded, step, masks);
      break;
  }
};

export const isReferenceStreamStep = (
  step: PipelineStep,
): step is ReferenceStreamStep =>
  step.kind === "jpeg.byteMutation" ||
  step.kind === "jpeg.reverse" ||
  step.kind === "jpeg.duplicate" ||
  step.kind === "jpeg.interleave";
