import type { Mask } from "@/types/mask";
import { createCellFilter, resolveWorkingCells } from "./createCellFilter";
import type { ReferenceGrid } from "./referenceGrid";

const grid: ReferenceGrid = {
  columns: 10,
  rows: 10,
  nativeColumns: 10,
  nativeRows: 10,
  cellCount: 100,
};

const buildMask = (overrides: Partial<Mask> = {}): Mask => ({
  id: "mask-1",
  name: "Region 1",
  shape: "rect",
  x: 0.2,
  y: 0.2,
  width: 0.2,
  height: 0.2,
  mode: "confine",
  appliesToAllSteps: false,
  ...overrides,
});

const cellAt = (column: number, row: number): number =>
  row * grid.columns + column;

describe("createCellFilter", () => {
  describe("when no region applies", () => {
    it("admits every cell", () => {
      const allows = createCellFilter(grid, []);

      expect(allows(0)).toBe(true);
      expect(allows(grid.cellCount - 1)).toBe(true);
    });
  });

  describe("when a rectangle covers the second and third columns and rows", () => {
    const allows = createCellFilter(grid, [buildMask()]);

    it("admits the cells inside it", () => {
      expect(allows(cellAt(2, 2))).toBe(true);
      expect(allows(cellAt(3, 3))).toBe(true);
    });

    it("refuses the cells outside it", () => {
      expect(allows(cellAt(1, 2))).toBe(false);
      expect(allows(cellAt(4, 2))).toBe(false);
      expect(allows(cellAt(2, 1))).toBe(false);
      expect(allows(cellAt(2, 4))).toBe(false);
    });

    it("does not leak across an exact cell boundary", () => {
      expect(allows(cellAt(1, 1))).toBe(false);
    });
  });

  describe("when the region protects instead of confining", () => {
    const allows = createCellFilter(grid, [buildMask({ mode: "protect" })]);

    it("refuses what it encloses and admits the rest", () => {
      expect(allows(cellAt(2, 2))).toBe(false);
      expect(allows(cellAt(0, 0))).toBe(true);
      expect(allows(cellAt(9, 9))).toBe(true);
    });
  });

  describe("when several regions apply at once", () => {
    it("admits only what every one of them allows", () => {
      const guard = buildMask({
        id: "guard",
        mode: "protect",
        x: 0.21,
        y: 0.2,
        width: 0.08,
        height: 1,
      });
      const own = buildMask({ x: 0.2, y: 0.2, width: 0.4, height: 0.4 });
      const allows = createCellFilter(grid, [guard, own]);

      expect(allows(cellAt(2, 2))).toBe(false);
      expect(allows(cellAt(3, 2))).toBe(true);
      expect(allows(cellAt(9, 9))).toBe(false);
    });
  });

  describe("when the region is narrower than a single cell", () => {
    it("still admits the cell it lands in", () => {
      const allows = createCellFilter(grid, [
        buildMask({ x: 0.52, y: 0.52, width: 0.01, height: 0.01 }),
      ]);

      expect(allows(cellAt(5, 5))).toBe(true);
      expect(allows(cellAt(6, 5))).toBe(false);
    });
  });

  describe("when the region is an ellipse", () => {
    const fine: ReferenceGrid = {
      columns: 40,
      rows: 40,
      nativeColumns: 40,
      nativeRows: 40,
      cellCount: 1600,
    };
    const fullFrame = { x: 0, y: 0, width: 1, height: 1 };
    const cell = (column: number, row: number) => row * fine.columns + column;

    const ellipse = createCellFilter(fine, [
      buildMask({ shape: "ellipse", ...fullFrame }),
    ]);
    const rectangle = createCellFilter(fine, [buildMask(fullFrame)]);

    it("admits the middle of the frame", () => {
      expect(ellipse(cell(20, 20))).toBe(true);
    });

    it("admits the cells on its axes", () => {
      expect(ellipse(cell(20, 0))).toBe(true);
      expect(ellipse(cell(0, 20))).toBe(true);
    });

    it("refuses the corners a rectangle of the same bounds would catch", () => {
      expect(rectangle(cell(0, 0))).toBe(true);
      expect(ellipse(cell(0, 0))).toBe(false);
      expect(ellipse(cell(39, 39))).toBe(false);
    });
  });

  describe("when the region runs past the edge of the frame", () => {
    it("clamps instead of wrapping onto the opposite side", () => {
      const allows = createCellFilter(grid, [
        buildMask({ x: 0.9, y: 0, width: 0.5, height: 1 }),
      ]);

      expect(allows(cellAt(9, 0))).toBe(true);
      expect(allows(cellAt(0, 0))).toBe(false);
    });
  });
});

describe("resolveWorkingCells", () => {
  describe("when no region applies", () => {
    it("is the identity, so unmasked recipes keep their arithmetic", () => {
      const cells = resolveWorkingCells(grid, []);

      expect(cells).toHaveLength(grid.cellCount);
      expect(cells.every((cell, index) => cell === index)).toBe(true);
    });
  });

  describe("when a region applies", () => {
    it("returns only the admitted cells, in raster order", () => {
      const cells = resolveWorkingCells(grid, [
        buildMask({ x: 0.2, y: 0, width: 0.2, height: 0.1 }),
      ]);

      expect(cells).toEqual([2, 3]);
    });

    it("returns nothing when the region admits no cell", () => {
      const cells = resolveWorkingCells(grid, [
        buildMask({ x: 0, y: 0, width: 1, height: 1, mode: "protect" }),
      ]);

      expect(cells).toEqual([]);
    });
  });
});
