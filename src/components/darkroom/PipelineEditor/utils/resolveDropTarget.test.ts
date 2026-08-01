import { resolveDropTarget } from "./resolveDropTarget";

describe("resolveDropTarget", () => {
  describe("when the step is dropped where it already is", () => {
    it("reports no move for the gap above it", () => {
      expect(resolveDropTarget(2, 2)).toBeUndefined();
    });

    it("reports no move for the gap below it", () => {
      expect(resolveDropTarget(2, 3)).toBeUndefined();
    });
  });

  describe("when the step moves earlier", () => {
    it("uses the gap directly", () => {
      expect(resolveDropTarget(2, 0)).toBe(0);
      expect(resolveDropTarget(3, 1)).toBe(1);
    });
  });

  describe("when the step moves later", () => {
    it("accounts for the gap shifting once the step is lifted out", () => {
      expect(resolveDropTarget(0, 4)).toBe(3);
      expect(resolveDropTarget(0, 2)).toBe(1);
      expect(resolveDropTarget(1, 3)).toBe(2);
    });
  });

  describe("when a three-step pipeline is reordered", () => {
    it("moves the first step to the end", () => {
      expect(resolveDropTarget(0, 3)).toBe(2);
    });

    it("moves the last step to the front", () => {
      expect(resolveDropTarget(2, 0)).toBe(0);
    });

    it("swaps the middle step with the one above it", () => {
      expect(resolveDropTarget(1, 0)).toBe(0);
    });

    it("swaps the middle step with the one below it", () => {
      expect(resolveDropTarget(1, 3)).toBe(2);
    });
  });
});
