import { migratePipeline, migratePreset } from "./migratePipeline";
import { pipelineSchema, presetSchema } from "./pipelineSchema";

const versionOnePipeline = (intervalMcu: number) => ({
  version: 1,
  seed: "legacy",
  source: "jpeg",
  demosaic: 3,
  steps: [
    {
      id: "jpeg.restart-1",
      kind: "jpeg.restart",
      enabled: true,
      params: { intervalMcu },
    },
    {
      id: "jpeg.reverse-1",
      kind: "jpeg.reverse",
      enabled: true,
      params: { rangeStart: 10, rangeEnd: 20 },
    },
  ],
});

describe("migratePipeline", () => {
  describe("when a version 1 recipe is read", () => {
    it("converts the absolute interval into bands per row", () => {
      const migrated = pipelineSchema.parse(
        migratePipeline(versionOnePipeline(6)),
      );

      expect(migrated.version).toBe(2);
      expect(migrated.steps[0].params).toEqual({ bandsPerRow: 62.5 });
    });

    it("honours a reference width when one is known", () => {
      const migrated = pipelineSchema.parse(
        migratePipeline(versionOnePipeline(6), 1024),
      );

      expect(migrated.steps[0].params).toEqual({
        bandsPerRow: 64 / 6,
      });
    });

    it("keeps an interval of zero meaning no restarts", () => {
      const migrated = pipelineSchema.parse(
        migratePipeline(versionOnePipeline(0)),
      );

      expect(migrated.steps[0].params).toEqual({ bandsPerRow: 0 });
    });

    it("leaves other steps untouched", () => {
      const migrated = pipelineSchema.parse(
        migratePipeline(versionOnePipeline(6)),
      );

      expect(migrated.steps[1]).toMatchObject({
        kind: "jpeg.reverse",
        params: { rangeStart: 10, rangeEnd: 20 },
      });
    });

    it("clamps a density the schema would refuse", () => {
      const migrated = pipelineSchema.parse(
        migratePipeline(versionOnePipeline(1)),
      );

      expect(migrated.steps[0].params).toEqual({ bandsPerRow: 128 });
    });
  });

  describe("when a current recipe is read", () => {
    it("passes it through unchanged", () => {
      const current = {
        version: 2,
        seed: "current",
        source: "jpeg",
        demosaic: 3,
        steps: [
          {
            id: "jpeg.restart-1",
            kind: "jpeg.restart",
            enabled: true,
            params: { bandsPerRow: 12 },
          },
        ],
      };

      expect(migratePipeline(current)).toEqual(current);
    });

    it("lifts per-byte noise into a bounded number of coherent events", () => {
      const current = {
        version: 2,
        seed: "legacy-density",
        source: "jpeg",
        demosaic: 3,
        steps: [
          {
            id: "jpeg.byteMutation-1",
            kind: "jpeg.byteMutation",
            enabled: true,
            params: {
              density: 0.001,
              rangeStart: 10,
              rangeEnd: 90,
              mode: "xor",
              amount: 64,
            },
          },
        ],
      };

      const migrated = pipelineSchema.parse(migratePipeline(current));

      expect(migrated.steps[0].params).toMatchObject({ events: 6, burst: 1 });
      expect(migrated.steps[0].params).not.toHaveProperty("density");
    });

    it("removes the legacy detail overlay and absolute interleave chunks", () => {
      const current = {
        version: 2,
        seed: "legacy-overlay",
        source: "jpeg",
        engine: "blockcodec",
        blockSettings: {
          blockFraction: 0.025,
          quantizationStrength: 2,
          quantizationCurve: "linear",
          detailPreservation: 0.8,
        },
        demosaic: 3,
        steps: [
          {
            id: "jpeg.interleave-1",
            kind: "jpeg.interleave",
            enabled: true,
            params: {
              firstStart: 10,
              secondStart: 60,
              length: 12,
              chunkBytes: 96,
            },
          },
        ],
      };

      const migrated = pipelineSchema.parse(migratePipeline(current));

      expect(migrated.blockSettings?.detailPreservation).toBe(0);
      expect(migrated.steps[0].params).toMatchObject({ chunks: 8 });
      expect(migrated.steps[0].params).not.toHaveProperty("chunkBytes");
    });
  });

  describe("when the input is not a recipe at all", () => {
    it("returns it untouched rather than inventing one", () => {
      expect(migratePipeline(undefined)).toBeUndefined();
      expect(migratePipeline("nonsense")).toBe("nonsense");
      expect(migratePipeline({ version: 99 })).toEqual({ version: 99 });
    });
  });
});

describe("migratePreset", () => {
  describe("when a version 1 preset records its reference width", () => {
    it("uses it to convert the interval", () => {
      const migrated = presetSchema.parse(
        migratePreset({
          id: "legacy",
          name: "Legacy",
          referenceWidth: 1024,
          pipeline: versionOnePipeline(8),
        }),
      );

      expect(migrated.pipeline.steps[0].params).toEqual({ bandsPerRow: 8 });
    });
  });

  describe("when a version 1 preset records no width", () => {
    it("falls back to the width the shipped recipes were authored at", () => {
      const migrated = presetSchema.parse(
        migratePreset({
          id: "legacy",
          name: "Legacy",
          pipeline: versionOnePipeline(375),
        }),
      );

      expect(migrated.pipeline.steps[0].params).toEqual({ bandsPerRow: 1 });
    });
  });

  describe("when the input is not a preset", () => {
    it("returns it untouched", () => {
      expect(migratePreset(42)).toBe(42);
    });
  });
});
