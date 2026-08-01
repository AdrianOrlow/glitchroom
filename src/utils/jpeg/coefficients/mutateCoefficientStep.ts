import { BLOCK_SIZE, ZIGZAG_ORDER } from "@/constants/jpeg";
import type { DecodedScan } from "@/types/jpeg";
import type { Mask } from "@/types/mask";
import type { PipelineStep } from "@/types/pipeline";
import type { JpegHeaders } from "../parseJpegHeaders";
import { resolveWorkingCells } from "./createCellFilter";
import {
  createReferenceGrid,
  forEachBlockInCell,
  transferCellCoefficients,
} from "./referenceGrid";

const MIN_COEFFICIENT = -1023;
const MAX_COEFFICIENT = 1023;

type CoefficientStep = Extract<PipelineStep, { kind: `block.${string}` }>;

const clampCoefficient = (value: number): number =>
  Math.max(MIN_COEFFICIENT, Math.min(MAX_COEFFICIENT, Math.round(value)));

const toIndex = (count: number, position: number): number =>
  Math.max(0, Math.min(count - 1, Math.floor(position * count)));

const toIndexRange = (
  count: number,
  start: number,
  end: number,
): readonly [number, number] => {
  const first = toIndex(count, start);

  return [first, Math.max(first, Math.min(count, Math.ceil(end * count)))];
};

const injectDcDrift = (
  decoded: DecodedScan,
  headers: JpegHeaders,
  step: Extract<CoefficientStep, { kind: "block.dcDrift" }>,
  masks: readonly Mask[],
): void => {
  for (const [componentIndex, plane] of decoded.coefficients.entries()) {
    const component = decoded.frame.components[componentIndex];
    const grid = createReferenceGrid(decoded.frame, component);
    const cells = resolveWorkingCells(grid, masks);

    if (cells.length === 0) {
      continue;
    }

    const start = toIndex(cells.length, step.params.position);
    const cellSpan =
      step.params.restartFraction <= 0
        ? cells.length - start
        : Math.max(1, Math.round(grid.columns * step.params.restartFraction));
    const end = Math.min(cells.length, start + cellSpan);
    const quantization =
      headers.quantizationTables[component.quantizationTableId]?.[0] ?? 1;
    const shift = Math.round((step.params.amount * 8) / quantization);

    for (let index = start; index < end; index += 1) {
      forEachBlockInCell(grid, cells[index], (block) => {
        const offset = block * BLOCK_SIZE;
        plane[offset] = clampCoefficient(plane[offset] + shift);
      });
    }
  }
};

const truncateFrequencies = (
  decoded: DecodedScan,
  step: Extract<CoefficientStep, { kind: "block.frequencyTruncate" }>,
  masks: readonly Mask[],
): void => {
  const cutoff = Math.max(
    1,
    Math.min(BLOCK_SIZE - 1, Math.round(step.params.cutoff * (BLOCK_SIZE - 1))),
  );

  for (const [componentIndex, plane] of decoded.coefficients.entries()) {
    const grid = createReferenceGrid(
      decoded.frame,
      decoded.frame.components[componentIndex],
    );
    const cells = resolveWorkingCells(grid, masks);
    const [start, end] = toIndexRange(
      cells.length,
      step.params.start,
      step.params.end,
    );

    for (let index = start; index < end; index += 1) {
      forEachBlockInCell(grid, cells[index], (block) => {
        const offset = block * BLOCK_SIZE;

        for (let scan = 1; scan < BLOCK_SIZE; scan += 1) {
          if (
            (step.params.direction === "above" && scan > cutoff) ||
            (step.params.direction === "below" && scan < cutoff)
          ) {
            plane[offset + scan] = 0;
          }
        }
      });
    }
  }
};

const exchangeAc = (
  decoded: DecodedScan,
  step: Extract<CoefficientStep, { kind: "block.exchangeAc" }>,
  masks: readonly Mask[],
): void => {
  const frequencyStart = Math.max(
    1,
    Math.floor(step.params.frequencyStart * BLOCK_SIZE),
  );
  const frequencyEnd = Math.max(
    frequencyStart,
    Math.min(BLOCK_SIZE, Math.ceil(step.params.frequencyEnd * BLOCK_SIZE)),
  );

  for (const [componentIndex, plane] of decoded.coefficients.entries()) {
    const grid = createReferenceGrid(
      decoded.frame,
      decoded.frame.components[componentIndex],
    );
    const cells = resolveWorkingCells(grid, masks);

    if (cells.length === 0) {
      continue;
    }

    const [start, end] = toIndexRange(
      cells.length,
      step.params.start,
      step.params.end,
    );
    const offsetCells = Math.max(
      1,
      Math.round(step.params.blockOffset * cells.length),
    );
    const snapshot = plane.slice();

    for (let index = start; index < end; index += 1) {
      const other = (index + offsetCells) % cells.length;

      if (other >= index) {
        transferCellCoefficients(
          plane,
          snapshot,
          grid,
          cells[index],
          cells[other],
          frequencyStart,
          frequencyEnd,
          true,
        );
      }
    }
  }
};

const rearrange = (
  decoded: DecodedScan,
  step: Extract<CoefficientStep, { kind: "block.rearrange" }>,
  masks: readonly Mask[],
): void => {
  const isSwap = step.params.mode === "swap";

  for (const [componentIndex, plane] of decoded.coefficients.entries()) {
    const component = decoded.frame.components[componentIndex];
    const grid = createReferenceGrid(decoded.frame, component);
    const cells = resolveWorkingCells(grid, masks);

    if (cells.length === 0) {
      continue;
    }

    const segmentLength = Math.max(
      1,
      Math.round(grid.columns * Math.max(step.params.restartFraction, 1)),
    );
    const segmentCount = Math.ceil(cells.length / segmentLength);
    const segmentIndex = Math.min(
      segmentCount - 1,
      Math.floor(step.params.segment * segmentCount),
    );
    const segmentStart = segmentIndex * segmentLength;
    const available = Math.min(segmentLength, cells.length - segmentStart);
    const source =
      segmentStart +
      Math.min(available - 1, Math.floor(step.params.source * available));
    const target =
      segmentStart +
      Math.min(available - 1, Math.floor(step.params.target * available));
    const length = Math.min(
      available,
      Math.max(1, Math.round(step.params.length * available)),
    );
    const snapshot = plane.slice();

    for (let index = 0; index < length; index += 1) {
      const sourceIndex =
        segmentStart + ((source - segmentStart + index) % available);
      const targetIndex =
        segmentStart + ((target - segmentStart + index) % available);

      transferCellCoefficients(
        plane,
        snapshot,
        grid,
        cells[sourceIndex],
        cells[targetIndex],
        0,
        BLOCK_SIZE,
        isSwap,
      );
    }
  }
};

const xorCoefficients = (
  decoded: DecodedScan,
  step: Extract<CoefficientStep, { kind: "block.xor" }>,
  masks: readonly Mask[],
): void => {
  const frequencyStart = Math.max(
    0,
    Math.floor(step.params.frequencyStart * BLOCK_SIZE),
  );
  const frequencyEnd = Math.max(
    frequencyStart,
    Math.min(BLOCK_SIZE, Math.ceil(step.params.frequencyEnd * BLOCK_SIZE)),
  );

  for (const [componentIndex, plane] of decoded.coefficients.entries()) {
    const grid = createReferenceGrid(
      decoded.frame,
      decoded.frame.components[componentIndex],
    );
    const cells = resolveWorkingCells(grid, masks);
    const [start, end] = toIndexRange(
      cells.length,
      step.params.start,
      step.params.end,
    );

    for (let index = start; index < end; index += 1) {
      forEachBlockInCell(grid, cells[index], (block) => {
        const offset = block * BLOCK_SIZE;

        for (let scan = frequencyStart; scan < frequencyEnd; scan += 1) {
          const value = plane[offset + scan];
          const sign = value < 0 ? -1 : 1;
          plane[offset + scan] = clampCoefficient(
            sign * (Math.abs(value) ^ step.params.mask),
          );
        }
      });
    }
  }
};

const rotateFrequencies = (
  decoded: DecodedScan,
  step: Extract<CoefficientStep, { kind: "block.rotate" }>,
  masks: readonly Mask[],
): void => {
  const acCount = BLOCK_SIZE - 1;
  const amount =
    ((Math.round(step.params.amount * acCount) % acCount) + acCount) % acCount;

  if (amount === 0) {
    return;
  }

  const scratch = new Int16Array(acCount);

  for (const [componentIndex, plane] of decoded.coefficients.entries()) {
    const grid = createReferenceGrid(
      decoded.frame,
      decoded.frame.components[componentIndex],
    );
    const cells = resolveWorkingCells(grid, masks);
    const [start, end] = toIndexRange(
      cells.length,
      step.params.start,
      step.params.end,
    );

    for (let index = start; index < end; index += 1) {
      forEachBlockInCell(grid, cells[index], (block) => {
        const offset = block * BLOCK_SIZE;

        for (let scan = 0; scan < acCount; scan += 1) {
          scratch[(scan + amount) % acCount] = plane[offset + scan + 1];
        }

        plane.set(scratch, offset + 1);
      });
    }
  }
};

const resolveQuantizationScales = (
  step: Extract<CoefficientStep, { kind: "block.quantMismatch" }>,
): Float64Array => {
  const maximumRadius = Math.SQRT2 * 7;
  const scales = new Float64Array(BLOCK_SIZE);

  for (let scan = 0; scan < BLOCK_SIZE; scan += 1) {
    const naturalIndex = ZIGZAG_ORDER[scan];
    const x = naturalIndex % 8;
    const y = Math.floor(naturalIndex / 8);
    const radius = Math.sqrt(x * x + y * y) / maximumRadius;
    scales[scan] = step.params.strength * (1 + radius * step.params.radialBias);
  }

  return scales;
};

const applyQuantizationMismatch = (
  decoded: DecodedScan,
  step: Extract<CoefficientStep, { kind: "block.quantMismatch" }>,
  masks: readonly Mask[],
): void => {
  const scales = resolveQuantizationScales(step);

  const rescaleBlock = (plane: Int16Array, offset: number) => {
    for (let scan = 0; scan < BLOCK_SIZE; scan += 1) {
      plane[offset + scan] = clampCoefficient(
        plane[offset + scan] * scales[scan],
      );
    }
  };

  if (masks.length === 0) {
    for (const plane of decoded.coefficients) {
      for (let offset = 0; offset < plane.length; offset += BLOCK_SIZE) {
        rescaleBlock(plane, offset);
      }
    }

    return;
  }

  for (const [componentIndex, plane] of decoded.coefficients.entries()) {
    const grid = createReferenceGrid(
      decoded.frame,
      decoded.frame.components[componentIndex],
    );

    for (const cell of resolveWorkingCells(grid, masks)) {
      forEachBlockInCell(grid, cell, (block) => {
        rescaleBlock(plane, block * BLOCK_SIZE);
      });
    }
  }
};

export const mutateCoefficientStep = (
  decoded: DecodedScan,
  headers: JpegHeaders,
  step: CoefficientStep,
  masks: readonly Mask[],
): void => {
  switch (step.kind) {
    case "block.dcDrift":
      injectDcDrift(decoded, headers, step, masks);
      break;
    case "block.frequencyTruncate":
      truncateFrequencies(decoded, step, masks);
      break;
    case "block.exchangeAc":
      exchangeAc(decoded, step, masks);
      break;
    case "block.rearrange":
      rearrange(decoded, step, masks);
      break;
    case "block.xor":
      xorCoefficients(decoded, step, masks);
      break;
    case "block.rotate":
      rotateFrequencies(decoded, step, masks);
      break;
    case "block.quantMismatch":
      applyQuantizationMismatch(decoded, step, masks);
      break;
  }
};

export const isCoefficientStep = (
  step: PipelineStep,
): step is CoefficientStep => step.kind.startsWith("block.");
