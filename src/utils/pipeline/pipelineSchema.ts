import { z } from "zod";

const percent = z.number().min(0).max(100);
const unitInterval = z.number().min(0).max(1);
const normalizedRange = {
  start: unitInterval,
  end: unitInterval,
};

export const byteMutationModeSchema = z.enum(["replace", "xor", "shift"]);

export const demosaicAlgorithmSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(3),
  z.literal(11),
  z.literal(12),
]);

const stepIdentity = {
  id: z.string().min(1),
  enabled: z.boolean(),
};

const jpegRestartStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("jpeg.restart"),
  params: z.object({
    bandsPerRow: z.number().min(0).max(128),
  }),
});

const jpegByteMutationStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("jpeg.byteMutation"),
  params: z
    .object({
      density: unitInterval.optional(),
      events: z.number().int().min(0).max(256).optional(),
      burst: z.number().int().min(1).max(32).optional(),
      rangeStart: percent,
      rangeEnd: percent,
      mode: byteMutationModeSchema,
      amount: z.number().int().min(0).max(255),
    })
    .refine(
      ({ density, events }) => density !== undefined || events !== undefined,
      "byte mutation needs an event count or a legacy density",
    ),
});

const jpegReverseStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("jpeg.reverse"),
  params: z.object({
    rangeStart: percent,
    rangeEnd: percent,
  }),
});

const jpegDuplicateStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("jpeg.duplicate"),
  params: z.object({
    sourceStart: percent,
    length: percent,
    targetStart: percent,
  }),
});

const jpegInterleaveStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("jpeg.interleave"),
  params: z
    .object({
      firstStart: percent,
      secondStart: percent,
      length: percent,
      chunkBytes: z.number().int().min(1).max(4096).optional(),
      chunks: z.number().int().min(2).max(64).optional(),
    })
    .refine(
      ({ chunkBytes, chunks }) =>
        chunkBytes !== undefined || chunks !== undefined,
      "interleave needs a chunk count or a legacy byte size",
    ),
});

const bayerPhaseRollStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("bayer.phaseRoll"),
  params: z.object({
    axis: z.enum(["x", "y"]),
    amount: z.number().int().min(-4096).max(4096),
  }),
});

const bayerSwapGreensStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("bayer.swapGreens"),
  params: z.object({}),
});

const bayerBitMaskXorStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("bayer.bitMaskXor"),
  params: z.object({
    bit: z.number().int().min(0).max(15),
    density: unitInterval,
  }),
});

const bayerRowShearStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("bayer.rowShear"),
  params: z.object({
    everyK: z.number().int().min(1).max(1024),
    amount: z.number().int().min(-4096).max(4096),
  }),
});

const bayerChannelScrambleStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("bayer.channelScramble"),
  params: z.object({
    permutation: z
      .tuple([
        z.number().int().min(0).max(3),
        z.number().int().min(0).max(3),
        z.number().int().min(0).max(3),
        z.number().int().min(0).max(3),
      ])
      .refine(
        (value) => new Set(value).size === 4,
        "permutation must use each of the four slots exactly once",
      ),
  }),
});

const blockDcDriftStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("block.dcDrift"),
  params: z.object({
    position: unitInterval,
    amount: z.number().min(-255).max(255),
    restartFraction: z.number().min(0).max(16),
  }),
});

const blockFrequencyTruncateStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("block.frequencyTruncate"),
  params: z.object({
    ...normalizedRange,
    cutoff: unitInterval,
    direction: z.enum(["above", "below"]),
  }),
});

const blockExchangeAcStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("block.exchangeAc"),
  params: z.object({
    ...normalizedRange,
    blockOffset: unitInterval,
    frequencyStart: unitInterval,
    frequencyEnd: unitInterval,
  }),
});

const blockRearrangeStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("block.rearrange"),
  params: z.object({
    segment: unitInterval,
    source: unitInterval,
    target: unitInterval,
    length: unitInterval,
    mode: z.enum(["duplicate", "swap"]),
    restartFraction: z.number().min(0).max(16),
  }),
});

const blockXorStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("block.xor"),
  params: z.object({
    ...normalizedRange,
    mask: z.number().int().min(0).max(65_535),
    frequencyStart: unitInterval,
    frequencyEnd: unitInterval,
  }),
});

const blockRotateStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("block.rotate"),
  params: z.object({
    ...normalizedRange,
    amount: z.number().min(-1).max(1),
  }),
});

const blockQuantMismatchStepSchema = z.object({
  ...stepIdentity,
  kind: z.literal("block.quantMismatch"),
  params: z.object({
    strength: z.number().min(0.05).max(8),
    radialBias: z.number().min(-0.95).max(8),
  }),
});

export const pipelineStepSchema = z.discriminatedUnion("kind", [
  jpegRestartStepSchema,
  jpegByteMutationStepSchema,
  jpegReverseStepSchema,
  jpegDuplicateStepSchema,
  jpegInterleaveStepSchema,
  bayerPhaseRollStepSchema,
  bayerSwapGreensStepSchema,
  bayerBitMaskXorStepSchema,
  bayerRowShearStepSchema,
  bayerChannelScrambleStepSchema,
  blockDcDriftStepSchema,
  blockFrequencyTruncateStepSchema,
  blockExchangeAcStepSchema,
  blockRearrangeStepSchema,
  blockXorStepSchema,
  blockRotateStepSchema,
  blockQuantMismatchStepSchema,
]);

export const PIPELINE_VERSION = 2;

export const pipelineSchema = z.object({
  version: z.literal(PIPELINE_VERSION),
  seed: z.string(),
  source: z.enum(["jpeg", "raw"]),
  engine: z.enum(["jpeg", "blockcodec"]).optional(),
  blockSettings: z
    .object({
      blockFraction: z
        .number()
        .min(2 / 16_384)
        .max(0.5),
      quantizationStrength: z.number().min(0).max(255),
      quantizationCurve: z.enum(["linear", "exponential", "stepped"]),
      detailPreservation: unitInterval.optional(),
    })
    .optional(),
  demosaic: demosaicAlgorithmSchema,
  steps: z.array(pipelineStepSchema),
});

export const presetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  referenceWidth: z.number().int().positive().optional(),
  pipeline: pipelineSchema,
});

export const presetIndexSchema = z.object({
  version: z.literal(1),
  presets: z.array(z.string().min(1)),
});
