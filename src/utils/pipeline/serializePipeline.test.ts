import type { Pipeline } from "@/types/pipeline";
import {
  decodePipelineFromHash,
  encodePipelineToHash,
} from "./serializePipeline";

const pipeline: Pipeline = {
  version: 2,
  seed: "wywoływanie",
  source: "jpeg",
  demosaic: 11,
  steps: [
    {
      id: "r",
      kind: "jpeg.restart",
      enabled: true,
      params: { bandsPerRow: 12 },
    },
    {
      id: "m",
      kind: "jpeg.byteMutation",
      enabled: false,
      params: {
        events: 11,
        burst: 1,
        rangeStart: 12.5,
        rangeEnd: 87.5,
        mode: "shift",
        amount: 200,
      },
    },
    {
      id: "p",
      kind: "bayer.phaseRoll",
      enabled: true,
      params: { axis: "y", amount: -3 },
    },
  ],
};

describe("pipeline serialisation", () => {
  describe("when a pipeline is encoded and decoded", () => {
    it("round-trips every field", async () => {
      const hash = await encodePipelineToHash(pipeline);

      await expect(decodePipelineFromHash(hash)).resolves.toEqual(pipeline);
    });

    it("survives a leading hash character", async () => {
      const hash = await encodePipelineToHash(pipeline);

      await expect(decodePipelineFromHash(`#${hash}`)).resolves.toEqual(
        pipeline,
      );
    });

    it("produces a URL-safe string", async () => {
      const hash = await encodePipelineToHash(pipeline);

      expect(hash).toMatch(/^[\w-]+$/);
    });

    it("is stable for the same input", async () => {
      const first = await encodePipelineToHash(pipeline);
      const second = await encodePipelineToHash(pipeline);

      expect(second).toBe(first);
    });
  });

  describe("when the hash is not a valid recipe", () => {
    it("returns undefined for an empty hash", async () => {
      await expect(decodePipelineFromHash("")).resolves.toBeUndefined();
      await expect(decodePipelineFromHash("#")).resolves.toBeUndefined();
    });

    it("returns undefined for junk that is not compressed data", async () => {
      await expect(
        decodePipelineFromHash("not-a-real-recipe"),
      ).resolves.toBeUndefined();
    });

    it("rejects a well-formed payload that fails the schema", async () => {
      const invalid = await encodePipelineToHash({
        ...pipeline,
        steps: [
          {
            id: "bad",
            kind: "jpeg.byteMutation",
            enabled: true,
            params: { ...pipeline.steps[1].params, events: 999 },
          } as Pipeline["steps"][number],
        ],
      });

      await expect(decodePipelineFromHash(invalid)).resolves.toBeUndefined();
    });
  });
});
