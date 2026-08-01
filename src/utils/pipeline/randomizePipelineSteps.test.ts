import { JPEG_OP_KINDS } from "@/constants/pipeline";
import { pipelineStepSchema } from "./pipelineSchema";
import {
  randomizePipelineSteps,
  randomizePipelineValues,
} from "./randomizePipelineSteps";

describe("randomizePipelineSteps", () => {
  describe("when operations are available", () => {
    it("creates a varied schema-valid stack", () => {
      const values = [0.8, 0.2, 0.7, 0.1, 0.6, 0.3, 0.9, 0.4, 0.5];
      let index = 0;
      const rng = () => values[index++ % values.length];

      const steps = randomizePipelineSteps(JPEG_OP_KINDS, rng);

      expect(steps.length).toBeGreaterThanOrEqual(2);
      expect(steps.length).toBeLessThanOrEqual(6);
      expect(new Set(steps.map((step) => step.kind)).size).toBe(steps.length);
      for (const step of steps) {
        expect(pipelineStepSchema.safeParse(step).success).toBe(true);
      }
    });
  });

  describe("when no operations are available", () => {
    it("returns an empty stack", () => {
      expect(randomizePipelineSteps([], () => 0.5)).toEqual([]);
    });
  });

  describe("when only values are randomized", () => {
    it("preserves the existing list, ids, order and enabled state", () => {
      const steps = [
        pipelineStepSchema.parse({
          id: "jpeg.restart-7",
          kind: "jpeg.restart",
          enabled: false,
          params: { bandsPerRow: 24 },
        }),
        pipelineStepSchema.parse({
          id: "block.rotate-2",
          kind: "block.rotate",
          enabled: true,
          params: { start: 0.1, end: 0.9, amount: 0.08 },
        }),
      ];

      const randomized = randomizePipelineValues(steps, () => 0.75);

      expect(
        randomized.map(({ id, kind, enabled }) => ({ id, kind, enabled })),
      ).toEqual(steps.map(({ id, kind, enabled }) => ({ id, kind, enabled })));
      expect(randomized.map((step) => step.params)).not.toEqual(
        steps.map((step) => step.params),
      );
    });
  });
});
