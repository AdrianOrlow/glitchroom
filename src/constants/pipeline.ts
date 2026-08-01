import type {
  DemosaicAlgorithm,
  OpKind,
  ParamsOfKind,
  Pipeline,
  PipelineSource,
} from "@/types/pipeline";
import { PIPELINE_VERSION } from "@/utils/pipeline/pipelineSchema";

export const DEFAULT_SEED = "glitchroom";

export const JPEG_STREAM_OP_KINDS = [
  "jpeg.restart",
  "jpeg.byteMutation",
  "jpeg.reverse",
  "jpeg.duplicate",
  "jpeg.interleave",
] as const satisfies readonly OpKind[];

export const BAYER_OP_KINDS = [
  "bayer.phaseRoll",
  "bayer.swapGreens",
  "bayer.bitMaskXor",
  "bayer.rowShear",
  "bayer.channelScramble",
] as const satisfies readonly OpKind[];

export const JPEG_COEFFICIENT_OP_KINDS = [
  "block.dcDrift",
  "block.frequencyTruncate",
  "block.exchangeAc",
  "block.rearrange",
  "block.xor",
  "block.rotate",
  "block.quantMismatch",
] as const satisfies readonly OpKind[];

export const JPEG_OP_KINDS = [
  ...JPEG_STREAM_OP_KINDS,
  ...JPEG_COEFFICIENT_OP_KINDS,
] as const satisfies readonly OpKind[];

export const OP_KINDS_BY_SOURCE: Record<PipelineSource, readonly OpKind[]> = {
  jpeg: JPEG_OP_KINDS,
  raw: BAYER_OP_KINDS,
};

export const MASKABLE_OP_KINDS = [
  "jpeg.byteMutation",
  "jpeg.reverse",
  "jpeg.duplicate",
  "jpeg.interleave",
  ...JPEG_COEFFICIENT_OP_KINDS,
] as const satisfies readonly OpKind[];

export const isMaskableOpKind = (kind: OpKind): boolean =>
  (MASKABLE_OP_KINDS as readonly OpKind[]).includes(kind);

export const OP_LABELS: Record<OpKind, string> = {
  "jpeg.restart": "Restart bands",
  "jpeg.byteMutation": "Corruption events",
  "jpeg.reverse": "Reverse data region",
  "jpeg.duplicate": "Duplicate data region",
  "jpeg.interleave": "Weave data regions",
  "bayer.phaseRoll": "Bayer phase roll",
  "bayer.swapGreens": "G1/G2 swap",
  "bayer.bitMaskXor": "Bit mask XOR",
  "bayer.rowShear": "Row shear",
  "bayer.channelScramble": "Channel scramble",
  "block.dcDrift": "DC band drift",
  "block.frequencyTruncate": "Frequency cutoff",
  "block.exchangeAc": "Exchange DCT texture",
  "block.rearrange": "Transplant DCT blocks",
  "block.xor": "Coefficient corruption",
  "block.rotate": "Rotate frequencies",
  "block.quantMismatch": "Quantization mismatch",
};

export const OP_DESCRIPTIONS: Record<OpKind, string> = {
  "jpeg.restart":
    "Adds restart markers that limit how far later entropy damage propagates.",
  "jpeg.byteMutation":
    "Introduces repeatable corruption events on the shared 320 px reference grid.",
  "jpeg.reverse":
    "Reverses a reference-grid data region while preserving native detail.",
  "jpeg.duplicate":
    "Copies one reference-grid region into another at the source resolution.",
  "jpeg.interleave":
    "Weaves low-frequency data between 320 px reference regions while retaining fine detail.",
  "bayer.phaseRoll":
    "Shifts the whole mosaic by N photosites. An odd shift makes demosaicing read red photosites as green: sharp image, impossible colour.",
  "bayer.swapGreens":
    "Swaps both green photosites inside every 2x2 block. Demosaicing starts hallucinating a regular weave on smooth surfaces.",
  "bayer.bitMaskXor":
    "XORs a chosen bit plane. High bits band the highlights, low bits are just noise.",
  "bayer.rowShear": "Shifts every k-th mosaic row by N photosites.",
  "bayer.channelScramble":
    "Permutes the R/G1/G2/B slots inside every 2x2 block.",
  "block.dcDrift":
    "Shifts real JPEG DC coefficients across one 320 px-scaled band.",
  "block.frequencyTruncate":
    "Removes a normalized band of spatial frequencies in zigzag order.",
  "block.exchangeAc": "Exchanges native AC texture between two regions.",
  "block.rearrange": "Copies a run of real 8x8 DCT blocks into another region.",
  "block.xor": "XORs selected coefficients without rasterizing the photograph.",
  "block.rotate": "Rotates native AC frequencies inside a selected range.",
  "block.quantMismatch":
    "Decodes coefficients with a deliberately different quantization curve.",
};

export const DEFAULT_STEP_PARAMS: {
  [TKind in OpKind]: ParamsOfKind<TKind>;
} = {
  "jpeg.restart": { bandsPerRow: 24 },
  "jpeg.byteMutation": {
    events: 5,
    burst: 1,
    rangeStart: 20,
    rangeEnd: 80,
    mode: "xor",
    amount: 0b0001_0000,
  },
  "jpeg.reverse": { rangeStart: 40, rangeEnd: 45 },
  "jpeg.duplicate": { sourceStart: 20, length: 5, targetStart: 60 },
  "jpeg.interleave": {
    firstStart: 20,
    secondStart: 60,
    length: 10,
    chunks: 8,
  },
  "bayer.phaseRoll": { axis: "x", amount: 1 },
  "bayer.swapGreens": {},
  "bayer.bitMaskXor": { bit: 11, density: 0.25 },
  "bayer.rowShear": { everyK: 4, amount: 3 },
  "bayer.channelScramble": { permutation: [0, 2, 1, 3] },
  "block.dcDrift": { position: 0.35, amount: 24, restartFraction: 1 },
  "block.frequencyTruncate": {
    start: 0,
    end: 1,
    cutoff: 0.35,
    direction: "above",
  },
  "block.exchangeAc": {
    start: 0,
    end: 1,
    blockOffset: 0.08,
    frequencyStart: 0.02,
    frequencyEnd: 0.45,
  },
  "block.rearrange": {
    segment: 0.4,
    source: 0.1,
    target: 0.65,
    length: 0.2,
    mode: "duplicate",
    restartFraction: 1,
  },
  "block.xor": {
    start: 0.15,
    end: 0.85,
    mask: 16,
    frequencyStart: 0.01,
    frequencyEnd: 0.4,
  },
  "block.rotate": { start: 0.1, end: 0.9, amount: 0.08 },
  "block.quantMismatch": { strength: 1.7, radialBias: 0.6 },
};

export const DEFAULT_DEMOSAIC: DemosaicAlgorithm = 3;

export const createEmptyPipeline = (source: PipelineSource): Pipeline => ({
  version: PIPELINE_VERSION,
  seed: DEFAULT_SEED,
  source,
  engine: "jpeg",
  demosaic: DEFAULT_DEMOSAIC,
  steps: [],
});
