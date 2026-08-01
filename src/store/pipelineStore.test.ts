import { createEmptyPipeline } from "@/constants/pipeline";
import { usePipelineStore } from "./pipelineStore";

const reset = () => {
  const pipeline = createEmptyPipeline("jpeg");
  usePipelineStore.setState({ pipeline });
};

const currentSteps = () => usePipelineStore.getState().pipeline.steps;

describe("usePipelineStore", () => {
  beforeEach(reset);

  describe("when a step is added", () => {
    it("appends it enabled, with the documented defaults", () => {
      usePipelineStore.getState().addStep("jpeg.restart");

      expect(currentSteps()).toHaveLength(1);
      expect(currentSteps()[0]).toMatchObject({
        kind: "jpeg.restart",
        enabled: true,
      });
    });

    it("gives repeated steps of the same kind distinct ids", () => {
      const { addStep } = usePipelineStore.getState();

      addStep("jpeg.byteMutation");
      addStep("jpeg.byteMutation");
      addStep("jpeg.byteMutation");

      const ids = currentSteps().map((step) => step.id);

      expect(new Set(ids).size).toBe(3);
    });
  });

  describe("when a step is toggled", () => {
    it("flips only that step", () => {
      const { addStep, toggleStep } = usePipelineStore.getState();

      addStep("jpeg.restart");
      addStep("jpeg.reverse");

      const [first, second] = currentSteps();
      toggleStep(first.id);

      expect(currentSteps()[0].enabled).toBe(false);
      expect(currentSteps()[1].enabled).toBe(true);
      expect(currentSteps()[1].id).toBe(second.id);
    });
  });

  describe("when a step is moved", () => {
    it("reorders the pipeline", () => {
      const { addStep, moveStep } = usePipelineStore.getState();

      addStep("jpeg.restart");
      addStep("jpeg.reverse");
      addStep("jpeg.duplicate");

      moveStep(2, 0);

      expect(currentSteps().map((step) => step.kind)).toEqual([
        "jpeg.duplicate",
        "jpeg.restart",
        "jpeg.reverse",
      ]);
    });

    it("ignores an out-of-range or no-op move", () => {
      const { addStep, moveStep } = usePipelineStore.getState();

      addStep("jpeg.restart");
      addStep("jpeg.reverse");

      const before = currentSteps().map((step) => step.id);

      moveStep(0, 0);
      moveStep(-1, 1);
      moveStep(0, 9);

      expect(currentSteps().map((step) => step.id)).toEqual(before);
    });
  });

  describe("when parameters are patched", () => {
    it("merges a valid change", () => {
      const { addStep, updateStepParams } = usePipelineStore.getState();

      addStep("jpeg.restart");
      updateStepParams(currentSteps()[0].id, { bandsPerRow: 32 });

      expect(currentSteps()[0].params).toEqual({ bandsPerRow: 32 });
    });

    it("discards a change the schema rejects", () => {
      const { addStep, updateStepParams } = usePipelineStore.getState();

      addStep("jpeg.byteMutation");
      const { id } = currentSteps()[0];
      const before = currentSteps()[0].params;

      updateStepParams(id, { density: 42 });

      expect(currentSteps()[0].params).toEqual(before);
    });

    it("leaves other steps alone", () => {
      const { addStep, updateStepParams } = usePipelineStore.getState();

      addStep("jpeg.restart");
      addStep("jpeg.reverse");

      const before = currentSteps()[1].params;
      updateStepParams(currentSteps()[0].id, { bandsPerRow: 7 });

      expect(currentSteps()[1].params).toEqual(before);
    });
  });

  describe("when a step is duplicated", () => {
    it("inserts the copy directly after the original", () => {
      const { addStep, duplicateStep } = usePipelineStore.getState();

      addStep("jpeg.restart");
      addStep("jpeg.reverse");

      duplicateStep(currentSteps()[0].id);

      expect(currentSteps().map((step) => step.kind)).toEqual([
        "jpeg.restart",
        "jpeg.restart",
        "jpeg.reverse",
      ]);
    });

    it("copies the parameters but gives the copy its own id", () => {
      const { addStep, updateStepParams, duplicateStep } =
        usePipelineStore.getState();

      addStep("jpeg.restart");
      const originalId = currentSteps()[0].id;
      updateStepParams(originalId, { bandsPerRow: 31 });

      duplicateStep(originalId);

      const [original, copy] = currentSteps();

      expect(copy.params).toEqual(original.params);
      expect(copy.id).not.toBe(original.id);
    });

    it("keeps the copy independent of the original", () => {
      const { addStep, duplicateStep, updateStepParams } =
        usePipelineStore.getState();

      addStep("jpeg.restart");
      duplicateStep(currentSteps()[0].id);

      updateStepParams(currentSteps()[1].id, { bandsPerRow: 2 });

      expect(currentSteps()[0].params).toEqual({ bandsPerRow: 24 });
      expect(currentSteps()[1].params).toEqual({ bandsPerRow: 2 });
    });

    it("ignores an unknown id", () => {
      const { addStep, duplicateStep } = usePipelineStore.getState();

      addStep("jpeg.restart");
      duplicateStep("nope");

      expect(currentSteps()).toHaveLength(1);
    });
  });

  describe("when the seed is randomised", () => {
    it("replaces it with a different one", () => {
      const { setSeed, randomizeSeed } = usePipelineStore.getState();

      setSeed("original");
      randomizeSeed();

      expect(usePipelineStore.getState().pipeline.seed).not.toBe("original");
      expect(usePipelineStore.getState().pipeline.seed).toMatch(
        /^[a-z]+-[a-z]+-\d{1,2}$/,
      );
    });

    it("leaves the steps alone", () => {
      const { addStep, randomizeSeed } = usePipelineStore.getState();

      addStep("jpeg.restart");
      const before = currentSteps();

      randomizeSeed();

      expect(currentSteps()).toEqual(before);
    });
  });

  describe("when the whole pipeline is randomised", () => {
    it("replaces its steps and parameters but preserves the seed", () => {
      const { addStep, setSeed, randomizePipeline } =
        usePipelineStore.getState();

      setSeed("keep-me");
      addStep("jpeg.restart");
      const before = currentSteps();
      randomizePipeline();

      expect(currentSteps()).not.toEqual(before);
      expect(currentSteps().length).toBeGreaterThanOrEqual(2);
      expect(usePipelineStore.getState().pipeline.seed).toBe("keep-me");
    });

    it("can randomize values without changing the step list", () => {
      const { addStep, randomizePipelineValues } = usePipelineStore.getState();

      addStep("jpeg.restart");
      addStep("block.rotate");
      const structure = currentSteps().map(({ id, kind, enabled }) => ({
        id,
        kind,
        enabled,
      }));
      randomizePipelineValues();

      expect(
        currentSteps().map(({ id, kind, enabled }) => ({ id, kind, enabled })),
      ).toEqual(structure);
    });
  });

  describe("when a step is removed", () => {
    it("takes only that step out", () => {
      const { addStep, removeStep } = usePipelineStore.getState();

      addStep("jpeg.restart");
      addStep("jpeg.reverse");

      removeStep(currentSteps()[0].id);

      expect(currentSteps()).toHaveLength(1);
      expect(currentSteps()[0].kind).toBe("jpeg.reverse");
    });
  });

  describe("when the image is restored to its original state", () => {
    it("clears JPEG damage without changing the seed", () => {
      const { addStep, setSeed, restoreOriginal } = usePipelineStore.getState();

      setSeed("keep-me");
      addStep("jpeg.reverse");
      restoreOriginal();

      expect(currentSteps()).toEqual([]);
      expect(usePipelineStore.getState().pipeline.seed).toBe("keep-me");
    });

    it("clears native coefficient damage too", () => {
      const { addStep, restoreOriginal } = usePipelineStore.getState();

      addStep("block.xor");
      restoreOriginal();

      expect(currentSteps()).toEqual([]);
    });
  });
});
