import { DEFAULT_STEP_PARAMS, MASKABLE_OP_KINDS } from "@/constants/pipeline";
import type { Mask, MaskPlan } from "@/types/mask";
import type { Pipeline, PipelineStep } from "@/types/pipeline";
import { createFixtureJpeg } from "@/utils/jpeg/createFixtureJpeg";
import { scanSegments } from "@/utils/jpeg/scanSegments";
import { applyJpegPipeline } from "./applyJpegPipeline";

const buildPipeline = (steps: PipelineStep[], seed = "test"): Pipeline => ({
  version: 2,
  seed,
  source: "jpeg",
  demosaic: 3,
  steps,
});

const buildPlan = (mask: Mask, stepIds: string[]): MaskPlan => ({
  masks: [mask],
  stepMasks: Object.fromEntries(stepIds.map((id) => [id, mask.id])),
});

const buildMask = (overrides: Partial<Mask> = {}): Mask => ({
  id: "mask-1",
  name: "Region 1",
  shape: "rect",
  x: 0,
  y: 0,
  width: 0.4,
  height: 0.4,
  mode: "confine",
  appliesToAllSteps: false,
  ...overrides,
});

const mutationStep = (id: string, enabled = true): PipelineStep => ({
  id,
  kind: "jpeg.byteMutation",
  enabled,
  params: {
    density: 0.05,
    rangeStart: 0,
    rangeEnd: 100,
    mode: "xor",
    amount: 0b0000_1000,
  },
});

const restartStep = (id: string, bandsPerRow: number): PipelineStep => ({
  id,
  kind: "jpeg.restart",
  enabled: true,
  params: { bandsPerRow },
});

describe("applyJpegPipeline", () => {
  describe("when the pipeline is empty", () => {
    it("returns the source untouched", () => {
      const fixture = createFixtureJpeg({ width: 64, height: 64 });
      const result = applyJpegPipeline(fixture.bytes, buildPipeline([]));

      expect(Array.from(result.bytes)).toEqual(Array.from(fixture.bytes));
      expect(result.notes).toEqual([]);
    });

    it("does not mutate the caller's buffer", () => {
      const fixture = createFixtureJpeg({ width: 64, height: 64 });
      const original = Uint8Array.from(fixture.bytes);

      applyJpegPipeline(fixture.bytes, buildPipeline([mutationStep("a")]));

      expect(Array.from(fixture.bytes)).toEqual(Array.from(original));
    });
  });

  describe("when the same recipe is run twice", () => {
    it("produces a bit-identical result", () => {
      const fixture = createFixtureJpeg({ width: 96, height: 96 });
      const pipeline = buildPipeline([restartStep("r", 4), mutationStep("m")]);

      const first = applyJpegPipeline(fixture.bytes, pipeline);
      const second = applyJpegPipeline(fixture.bytes, pipeline);

      expect(Array.from(second.bytes)).toEqual(Array.from(first.bytes));
    });

    it("produces a different result under a different seed", () => {
      const fixture = createFixtureJpeg({ width: 96, height: 96 });

      const first = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([mutationStep("m")], "seed-a"),
      );
      const second = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([mutationStep("m")], "seed-b"),
      );

      expect(Array.from(second.bytes)).not.toEqual(Array.from(first.bytes));
    });

    it("keeps the reference-space path bit-identical for a large image", () => {
      const fixture = createFixtureJpeg({ width: 640, height: 416 });
      const pipeline = buildPipeline([mutationStep("m")], "macro-seed");

      const first = applyJpegPipeline(fixture.bytes, pipeline);
      const second = applyJpegPipeline(fixture.bytes, pipeline);

      expect(first.failedStepId).toBeUndefined();
      expect(Array.from(second.bytes)).toEqual(Array.from(first.bytes));
    });

    it("uses the seed in the reference-space path for a large image", () => {
      const fixture = createFixtureJpeg({ width: 640, height: 416 });

      const first = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([mutationStep("m")], "macro-seed-a"),
      );
      const second = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([mutationStep("m")], "macro-seed-b"),
      );

      expect(Array.from(second.bytes)).not.toEqual(Array.from(first.bytes));
    });
  });

  describe("when a step is disabled", () => {
    it("skips it without shifting the other steps' randomness", () => {
      const fixture = createFixtureJpeg({ width: 96, height: 96 });

      const withDisabled = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([mutationStep("first", false), mutationStep("second")]),
      );
      const withoutStep = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([mutationStep("second")]),
      );

      expect(Array.from(withDisabled.bytes)).toEqual(
        Array.from(withoutStep.bytes),
      );
    });
  });

  describe("when the step order changes", () => {
    it("produces a different result", () => {
      const fixture = createFixtureJpeg({ width: 96, height: 96 });

      const mutateThenReframe = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([mutationStep("m"), restartStep("r", 4)]),
      );
      const reframeThenMutate = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([restartStep("r", 4), mutationStep("m")]),
      );

      expect(Array.from(reframeThenMutate.bytes)).not.toEqual(
        Array.from(mutateThenReframe.bytes),
      );
    });
  });

  describe("when a step cannot run", () => {
    const buildProgressive = () => {
      const fixture = createFixtureJpeg({ width: 64, height: 64 });
      const progressive = Uint8Array.from(fixture.bytes);
      const sofOffset = scanSegments(progressive).segments.find(
        (segment) => segment.marker === 0xc0,
      )?.offset;

      progressive[(sofOffset as number) + 1] = 0xc2;

      return progressive;
    };

    it("stops the run and names the step that failed", () => {
      const progressive = buildProgressive();

      const result = applyJpegPipeline(
        progressive,
        buildPipeline([restartStep("r", 4), mutationStep("m")]),
      );

      expect(result.failedStepId).toBe("r");
      expect(result.notes).toHaveLength(1);
      expect(result.notes[0]).toMatchObject({ stepId: "r", level: "error" });
      expect(result.notes[0].message).toMatch(/baseline sequential/i);
    });

    it("does not run the steps after it", () => {
      const progressive = buildProgressive();

      const result = applyJpegPipeline(
        progressive,
        buildPipeline([restartStep("r", 4), mutationStep("m")]),
      );

      expect(Array.from(result.bytes)).toEqual(Array.from(progressive));
    });

    it("leaves failedStepId unset when every step ran", () => {
      const fixture = createFixtureJpeg({ width: 64, height: 64 });

      const result = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([restartStep("r", 4), mutationStep("m")]),
      );

      expect(result.failedStepId).toBeUndefined();
    });

    it("reports a RAW step used on the JPEG path", () => {
      const fixture = createFixtureJpeg({ width: 64, height: 64 });
      const result = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([
          {
            id: "roll",
            kind: "bayer.phaseRoll",
            enabled: true,
            params: { axis: "x", amount: 1 },
          },
        ]),
      );

      expect(result.notes[0].message).toMatch(/RAW path/i);
    });
  });

  describe("when a restart transcode changes the file length", () => {
    it("re-locates the scan before the next step runs", () => {
      const fixture = createFixtureJpeg({ width: 96, height: 96 });
      const result = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([restartStep("r", 2), mutationStep("m")]),
      );

      expect(result.notes).toEqual([]);
      expect(() => scanSegments(result.bytes)).not.toThrow();
      expect(result.bytes.length).toBeGreaterThan(0);
    });
  });

  describe("when a step is confined to a mask", () => {
    const maskable: PipelineStep[] = [
      {
        id: "xor",
        kind: "block.xor",
        enabled: true,
        params: {
          start: 0,
          end: 1,
          mask: 24,
          frequencyStart: 0,
          frequencyEnd: 0.5,
        },
      },
      {
        id: "quant",
        kind: "block.quantMismatch",
        enabled: true,
        params: { strength: 2.4, radialBias: 0.5 },
      },
      {
        id: "mutate",
        kind: "jpeg.byteMutation",
        enabled: true,
        params: {
          events: 8,
          burst: 2,
          rangeStart: 0,
          rangeEnd: 100,
          mode: "xor",
          amount: 0b0001_0000,
        },
      },
    ];

    const runWith = (step: PipelineStep, mask?: Mask) => {
      const fixture = createFixtureJpeg({ width: 640, height: 416 });

      return applyJpegPipeline(
        fixture.bytes,
        buildPipeline([step], "mask-seed"),
        mask === undefined ? undefined : buildPlan(mask, [step.id]),
      );
    };

    it.each(maskable)("changes what $kind produces", (step) => {
      const masked = runWith(step, buildMask());
      const unmasked = runWith(step);

      expect(masked.failedStepId).toBeUndefined();
      expect(Array.from(masked.bytes)).not.toEqual(Array.from(unmasked.bytes));
    });

    it.each(
      maskable,
    )("leaves $kind untouched when the mask covers the whole frame", (step) => {
      const covered = runWith(
        step,
        buildMask({ x: 0, y: 0, width: 1, height: 1 }),
      );
      const unmasked = runWith(step);

      expect(Array.from(covered.bytes)).toEqual(Array.from(unmasked.bytes));
    });

    it("does nothing at all when the region admits no cell", () => {
      const empty = buildMask({
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        mode: "protect",
      });

      const viaXor = runWith(maskable[0], empty);
      const viaQuant = runWith(maskable[1], empty);

      expect(Array.from(viaXor.bytes)).toEqual(Array.from(viaQuant.bytes));
    });

    it("stays reproducible across runs", () => {
      const mask = buildMask({ shape: "ellipse" });

      expect(Array.from(runWith(maskable[2], mask).bytes)).toEqual(
        Array.from(runWith(maskable[2], mask).bytes),
      );
    });

    it.each(
      MASKABLE_OP_KINDS,
    )("still does something to the picture when %s is masked", (kind) => {
      const fixture = createFixtureJpeg({ width: 640, height: 416 });
      const step = {
        id: `${kind}-1`,
        kind,
        enabled: true,
        params: DEFAULT_STEP_PARAMS[kind],
      } as PipelineStep;

      const runMasked = (mask: Mask) =>
        applyJpegPipeline(
          fixture.bytes,
          buildPipeline([step], "defaults"),
          buildPlan(mask, [step.id]),
        );

      const suppressed = runMasked(
        buildMask({ x: 0, y: 0, width: 1, height: 1, mode: "protect" }),
      );
      const unmasked = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([step], "defaults"),
      );

      if (
        Buffer.compare(
          Buffer.from(unmasked.bytes),
          Buffer.from(suppressed.bytes),
        ) === 0
      ) {
        return;
      }

      const masked = runMasked(buildMask());

      expect(masked.failedStepId).toBeUndefined();
      expect(Array.from(masked.bytes)).not.toEqual(
        Array.from(suppressed.bytes),
      );
    });

    it("ignores a step pointing at a region that no longer exists", () => {
      const orphaned = runWith(maskable[0]);
      const dangling = applyJpegPipeline(
        createFixtureJpeg({ width: 640, height: 416 }).bytes,
        buildPipeline([maskable[0]], "mask-seed"),
        { masks: [], stepMasks: { [maskable[0].id]: "gone" } },
      );

      expect(Array.from(dangling.bytes)).toEqual(Array.from(orphaned.bytes));
    });

    it("binds every step at once when the region applies to all of them", () => {
      const fixture = createFixtureJpeg({ width: 640, height: 416 });
      const step = maskable[0];
      const everywhere = buildMask({
        appliesToAllSteps: true,
        mode: "protect",
      });

      const protectedRun = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([step], "mask-seed"),
        { masks: [everywhere], stepMasks: {} },
      );
      const unprotected = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([step], "mask-seed"),
      );

      expect(Array.from(protectedRun.bytes)).not.toEqual(
        Array.from(unprotected.bytes),
      );
    });

    it("intersects a global region with the one a step names", () => {
      const fixture = createFixtureJpeg({ width: 640, height: 416 });
      const step = maskable[0];
      const guard: Mask = {
        ...buildMask({ mode: "protect", appliesToAllSteps: true }),
        id: "guard",
        x: 0,
        y: 0,
        width: 0.2,
        height: 1,
      };
      const own = buildMask({ width: 1, height: 1 });

      const both = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([step], "mask-seed"),
        { masks: [guard, own], stepMasks: { [step.id]: own.id } },
      );
      const ownOnly = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([step], "mask-seed"),
        { masks: [own], stepMasks: { [step.id]: own.id } },
      );

      expect(Array.from(both.bytes)).not.toEqual(Array.from(ownOnly.bytes));
    });
  });

  describe("when a masked step falls back to the raw byte path", () => {
    const runSmall = () =>
      applyJpegPipeline(
        createFixtureJpeg({ width: 64, height: 64 }).bytes,
        buildPipeline(
          [
            {
              id: "mutate",
              kind: "jpeg.byteMutation",
              enabled: true,
              params: {
                events: 4,
                burst: 1,
                rangeStart: 0,
                rangeEnd: 100,
                mode: "xor",
                amount: 8,
              },
            },
          ],
          "small",
        ),
        buildPlan(buildMask(), ["mutate"]),
      );

    it("says the region could not be honoured instead of dropping it in silence", () => {
      const result = runSmall();

      expect(result.notes).toHaveLength(1);
      expect(result.notes[0]).toMatchObject({
        stepId: "mutate",
        level: "info",
      });
      expect(result.notes[0].message).toMatch(/region ignored/i);
    });

    it("still runs the step rather than refusing it", () => {
      const result = runSmall();

      expect(result.failedStepId).toBeUndefined();
    });
  });

  describe("when a native coefficient operation is used", () => {
    it("writes a valid JPEG with modified real DCT data", () => {
      const fixture = createFixtureJpeg({ width: 320, height: 160 });
      const result = applyJpegPipeline(
        fixture.bytes,
        buildPipeline([
          {
            id: "drift",
            kind: "block.dcDrift",
            enabled: true,
            params: { position: 0.3, amount: 72, restartFraction: 2 },
          },
        ]),
      );

      expect(result.notes).toEqual([]);
      expect(() => scanSegments(result.bytes)).not.toThrow();
      expect(Array.from(result.bytes)).not.toEqual(Array.from(fixture.bytes));
    });
  });
});
