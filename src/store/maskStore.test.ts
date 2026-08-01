import { createEmptyPipeline } from "@/constants/pipeline";
import { useMaskStore } from "./maskStore";
import { usePipelineStore } from "./pipelineStore";

const reset = () => useMaskStore.setState({ masks: [], stepMasks: {} });

const currentMasks = () => useMaskStore.getState().masks;
const currentStepMasks = () => useMaskStore.getState().stepMasks;

describe("useMaskStore", () => {
  beforeEach(reset);

  describe("when a region is added", () => {
    it("opens as a visible area of the frame", () => {
      const id = useMaskStore.getState().addMask();

      expect(currentMasks()).toHaveLength(1);
      expect(currentMasks()[0]).toMatchObject({
        id,
        shape: "rect",
        mode: "confine",
        appliesToAllSteps: false,
      });
      expect(currentMasks()[0].width).toBeGreaterThan(0);
      expect(currentMasks()[0].height).toBeGreaterThan(0);
    });

    it("gives repeated regions distinct ids", () => {
      const { addMask } = useMaskStore.getState();

      expect(new Set([addMask(), addMask(), addMask()]).size).toBe(3);
    });
  });

  describe("when a region is edited", () => {
    it("merges the patch", () => {
      const { addMask, updateMask } = useMaskStore.getState();
      const id = addMask();

      updateMask(id, { x: 0.1, mode: "protect" });

      expect(currentMasks()[0]).toMatchObject({ x: 0.1, mode: "protect" });
    });

    it("clamps a region the engine could not use", () => {
      const { addMask, updateMask } = useMaskStore.getState();
      const id = addMask();

      updateMask(id, { width: 0, x: -1 });

      expect(currentMasks()[0].width).toBeGreaterThan(0);
      expect(currentMasks()[0].x).toBe(0);
    });

    it("leaves the other regions alone", () => {
      const { addMask, updateMask } = useMaskStore.getState();
      const first = addMask();
      addMask();

      updateMask(first, { name: "Subject" });

      expect(currentMasks().map((mask) => mask.name)).toEqual([
        "Subject",
        "Region 2",
      ]);
    });
  });

  describe("when a step is bound to a region", () => {
    it("records it against that step only", () => {
      const { addMask, setStepMask } = useMaskStore.getState();
      const id = addMask();

      setStepMask("block.xor-1", id);

      expect(currentStepMasks()).toEqual({ "block.xor-1": id });
    });

    it("releases it back to the whole frame", () => {
      const { addMask, setStepMask } = useMaskStore.getState();
      const id = addMask();

      setStepMask("block.xor-1", id);
      setStepMask("block.xor-1", undefined);

      expect(currentStepMasks()).toEqual({});
    });
  });

  describe("when a region is removed", () => {
    it("releases every step that pointed at it", () => {
      const { addMask, setStepMask, removeMask } = useMaskStore.getState();
      const id = addMask();

      setStepMask("a", id);
      setStepMask("b", id);
      removeMask(id);

      expect(currentMasks()).toEqual([]);
      expect(currentStepMasks()).toEqual({});
    });

    it("leaves steps bound to a different region alone", () => {
      const { addMask, setStepMask, removeMask } = useMaskStore.getState();
      const kept = addMask();
      const dropped = addMask();

      setStepMask("a", kept);
      removeMask(dropped);

      expect(currentStepMasks()).toEqual({ a: kept });
    });
  });

  describe("when a preset replaces the recipe", () => {
    it("keeps the regions, which belong to the photograph", () => {
      const { addMask, setStepMask } = useMaskStore.getState();
      const id = addMask();
      setStepMask("block.xor-1", id);

      usePipelineStore.getState().replacePipeline(createEmptyPipeline("jpeg"));

      expect(currentMasks()).toHaveLength(1);
      expect(currentStepMasks()).toEqual({ "block.xor-1": id });
    });
  });

  describe("when the photograph is unloaded", () => {
    it("drops the regions with it", () => {
      const { addMask, setStepMask, clearMasks } = useMaskStore.getState();
      setStepMask("a", addMask());

      clearMasks();

      expect(currentMasks()).toEqual([]);
      expect(currentStepMasks()).toEqual({});
    });
  });
});
