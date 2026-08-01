import { BLOCK_SIZE } from "@/constants/jpeg";
import type { FrameComponent, JpegFrame } from "@/types/jpeg";

export const REFERENCE_WIDTH = 320;

export interface ReferenceGrid {
  columns: number;
  rows: number;
  nativeColumns: number;
  nativeRows: number;
  cellCount: number;
}

interface BlockBounds {
  xStart: number;
  xEnd: number;
  yStart: number;
  yEnd: number;
}

export const createReferenceGrid = (
  frame: JpegFrame,
  component: FrameComponent,
): ReferenceGrid => {
  const referenceHeight = Math.max(
    1,
    Math.round((REFERENCE_WIDTH * frame.height) / Math.max(frame.width, 1)),
  );
  const blockWidth =
    (8 * frame.maxHorizontalSampling) / component.horizontalSampling;
  const blockHeight =
    (8 * frame.maxVerticalSampling) / component.verticalSampling;
  const columns = Math.max(1, Math.ceil(REFERENCE_WIDTH / blockWidth));
  const rows = Math.max(1, Math.ceil(referenceHeight / blockHeight));

  return {
    columns,
    rows,
    nativeColumns: component.blocksPerLine,
    nativeRows: component.blocksPerColumn,
    cellCount: columns * rows,
  };
};

const resolveCellBounds = (grid: ReferenceGrid, cell: number): BlockBounds => {
  const clamped = Math.max(0, Math.min(grid.cellCount - 1, cell));
  const referenceX = clamped % grid.columns;
  const referenceY = Math.floor(clamped / grid.columns);
  const xStart = Math.floor((referenceX * grid.nativeColumns) / grid.columns);
  const yStart = Math.floor((referenceY * grid.nativeRows) / grid.rows);

  return {
    xStart,
    xEnd: Math.max(
      xStart + 1,
      Math.floor(((referenceX + 1) * grid.nativeColumns) / grid.columns),
    ),
    yStart,
    yEnd: Math.max(
      yStart + 1,
      Math.floor(((referenceY + 1) * grid.nativeRows) / grid.rows),
    ),
  };
};

const resolveUnitCell = (grid: ReferenceGrid, position: number): number =>
  Math.max(
    0,
    Math.min(grid.cellCount - 1, Math.floor(position * grid.cellCount)),
  );

export const resolvePercentCell = (
  grid: ReferenceGrid,
  position: number,
): number => resolveUnitCell(grid, position / 100);

export const forEachBlockInCell = (
  grid: ReferenceGrid,
  cell: number,
  callback: (block: number) => void,
): void => {
  const bounds = resolveCellBounds(grid, cell);

  for (let y = bounds.yStart; y < bounds.yEnd; y += 1) {
    for (let x = bounds.xStart; x < bounds.xEnd; x += 1) {
      callback(y * grid.nativeColumns + x);
    }
  }
};

const copyMappedCell = (
  target: Int16Array,
  source: Int16Array,
  grid: ReferenceGrid,
  sourceCell: number,
  targetCell: number,
  frequencyStart: number,
  frequencyEnd: number,
): void => {
  const from = resolveCellBounds(grid, sourceCell);
  const to = resolveCellBounds(grid, targetCell);
  const fromWidth = Math.max(1, from.xEnd - from.xStart);
  const fromHeight = Math.max(1, from.yEnd - from.yStart);
  const toWidth = Math.max(1, to.xEnd - to.xStart);
  const toHeight = Math.max(1, to.yEnd - to.yStart);

  for (let y = to.yStart; y < to.yEnd; y += 1) {
    const sourceY = Math.min(
      from.yEnd - 1,
      from.yStart + Math.floor(((y - to.yStart) * fromHeight) / toHeight),
    );

    for (let x = to.xStart; x < to.xEnd; x += 1) {
      const sourceX = Math.min(
        from.xEnd - 1,
        from.xStart + Math.floor(((x - to.xStart) * fromWidth) / toWidth),
      );
      const sourceOffset =
        (sourceY * grid.nativeColumns + sourceX) * BLOCK_SIZE;
      const targetOffset = (y * grid.nativeColumns + x) * BLOCK_SIZE;

      target.set(
        source.subarray(
          sourceOffset + frequencyStart,
          sourceOffset + frequencyEnd,
        ),
        targetOffset + frequencyStart,
      );
    }
  }
};

export const transferCellCoefficients = (
  plane: Int16Array,
  snapshot: Int16Array,
  grid: ReferenceGrid,
  sourceCell: number,
  targetCell: number,
  frequencyStart = 0,
  frequencyEnd = BLOCK_SIZE,
  swap = false,
): void => {
  copyMappedCell(
    plane,
    snapshot,
    grid,
    sourceCell,
    targetCell,
    frequencyStart,
    frequencyEnd,
  );

  if (swap) {
    copyMappedCell(
      plane,
      snapshot,
      grid,
      targetCell,
      sourceCell,
      frequencyStart,
      frequencyEnd,
    );
  }
};
