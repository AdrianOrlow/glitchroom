import type { Mask } from "@/types/mask";
import type { ReferenceGrid } from "./referenceGrid";

export type CellFilter = (cell: number) => boolean;

const ALLOW_EVERY_CELL: CellFilter = () => true;

interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const resolveBounds = (mask: Mask): Bounds => {
  const left = Math.min(1, Math.max(0, mask.x));
  const top = Math.min(1, Math.max(0, mask.y));

  return {
    left,
    top,
    right: Math.min(1, left + mask.width),
    bottom: Math.min(1, top + mask.height),
  };
};

const overlapsRectangle = (bounds: Bounds, cell: Bounds): boolean =>
  cell.left < bounds.right &&
  cell.right > bounds.left &&
  cell.top < bounds.bottom &&
  cell.bottom > bounds.top;

const overlapsEllipse = (bounds: Bounds, cell: Bounds): boolean => {
  const centerX = (bounds.left + bounds.right) / 2;
  const centerY = (bounds.top + bounds.bottom) / 2;
  const radiusX = (bounds.right - bounds.left) / 2;
  const radiusY = (bounds.bottom - bounds.top) / 2;

  if (radiusX <= 0 || radiusY <= 0) {
    return false;
  }

  const nearestX = Math.min(Math.max(centerX, cell.left), cell.right);
  const nearestY = Math.min(Math.max(centerY, cell.top), cell.bottom);
  const offsetX = (nearestX - centerX) / radiusX;
  const offsetY = (nearestY - centerY) / radiusY;

  return offsetX * offsetX + offsetY * offsetY <= 1;
};

const admits = (mask: Mask, grid: ReferenceGrid, cell: number): boolean => {
  const column = cell % grid.columns;
  const row = Math.floor(cell / grid.columns);
  const inside = (
    mask.shape === "ellipse" ? overlapsEllipse : overlapsRectangle
  )(resolveBounds(mask), {
    left: column / grid.columns,
    right: (column + 1) / grid.columns,
    top: row / grid.rows,
    bottom: (row + 1) / grid.rows,
  });

  return mask.mode === "protect" ? !inside : inside;
};

export const createCellFilter = (
  grid: ReferenceGrid,
  masks: readonly Mask[],
): CellFilter => {
  if (masks.length === 0) {
    return ALLOW_EVERY_CELL;
  }

  return (cell: number) => masks.every((mask) => admits(mask, grid, cell));
};

export const resolveWorkingCells = (
  grid: ReferenceGrid,
  masks: readonly Mask[],
): number[] => {
  const allows = createCellFilter(grid, masks);
  const cells: number[] = [];

  for (let cell = 0; cell < grid.cellCount; cell += 1) {
    if (allows(cell)) {
      cells.push(cell);
    }
  }

  return cells;
};
