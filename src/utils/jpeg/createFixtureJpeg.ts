import { BLOCK_SIZE, JPEG_MARKER, MARKER_PREFIX } from "@/constants/jpeg";
import type {
  FrameComponent,
  HuffmanTableSpec,
  JpegFrame,
  ScanCodingSpec,
} from "@/types/jpeg";
import { concatBytes } from "@/utils/binary/concatBytes";
import { createRng } from "@/utils/random/createRng";
import { encodeScan } from "./encodeScan";
import {
  buildAcTableSpec,
  buildDcTableSpec,
} from "./huffman/buildFlatTableSpec";

const SAMPLES_PER_BLOCK_EDGE = 8;
const QUANTISATION_VALUE = 16;

export interface FixtureComponentSpec {
  horizontalSampling: number;
  verticalSampling: number;
}

export interface FixtureJpegOptions {
  width: number;
  height: number;
  components?: FixtureComponentSpec[];
  restartIntervalMcu?: number;
  seed?: string;
}

export interface FixtureJpeg {
  bytes: Uint8Array;
  frame: JpegFrame;
  coefficients: Int16Array[];
  coding: ScanCodingSpec;
}

const buildFrame = (
  width: number,
  height: number,
  specs: FixtureComponentSpec[],
): JpegFrame => {
  const maxHorizontalSampling = Math.max(
    ...specs.map((spec) => spec.horizontalSampling),
  );
  const maxVerticalSampling = Math.max(
    ...specs.map((spec) => spec.verticalSampling),
  );

  const mcusPerLine = Math.ceil(
    width / (SAMPLES_PER_BLOCK_EDGE * maxHorizontalSampling),
  );
  const mcusPerColumn = Math.ceil(
    height / (SAMPLES_PER_BLOCK_EDGE * maxVerticalSampling),
  );

  const components: FrameComponent[] = specs.map((spec, index) => ({
    id: index + 1,
    horizontalSampling: spec.horizontalSampling,
    verticalSampling: spec.verticalSampling,
    quantizationTableId: 0,
    blocksPerMcu: spec.horizontalSampling * spec.verticalSampling,
    blocksPerLine: mcusPerLine * spec.horizontalSampling,
    blocksPerColumn: mcusPerColumn * spec.verticalSampling,
  }));

  return {
    precision: 8,
    width,
    height,
    components,
    maxHorizontalSampling,
    maxVerticalSampling,
    mcusPerLine,
    mcusPerColumn,
    totalMcus: mcusPerLine * mcusPerColumn,
  };
};

const generateCoefficients = (frame: JpegFrame, seed: string): Int16Array[] => {
  const rng = createRng(seed);

  return frame.components.map((component) => {
    const plane = new Int16Array(
      component.blocksPerLine * component.blocksPerColumn * BLOCK_SIZE,
    );

    for (let offset = 0; offset < plane.length; offset += BLOCK_SIZE) {
      plane[offset] = rng.nextInt(-400, 400);

      for (let index = 1; index < 12; index += 1) {
        if (rng.nextFloat() < 0.4) {
          plane[offset + index] = rng.nextInt(-60, 60);
        }
      }
    }

    return plane;
  });
};

const buildSegment = (marker: number, payload: number[]): Uint8Array => {
  const declaredLength = payload.length + 2;

  return Uint8Array.from([
    MARKER_PREFIX,
    marker,
    (declaredLength >> 8) & 0xff,
    declaredLength & 0xff,
    ...payload,
  ]);
};

const buildHuffmanSegment = (
  tableClass: number,
  tableId: number,
  spec: HuffmanTableSpec,
): Uint8Array =>
  buildSegment(JPEG_MARKER.DHT, [
    (tableClass << 4) | tableId,
    ...spec.counts,
    ...spec.symbols,
  ]);

export const createFixtureJpeg = (options: FixtureJpegOptions): FixtureJpeg => {
  const {
    width,
    height,
    components = [
      { horizontalSampling: 2, verticalSampling: 2 },
      { horizontalSampling: 1, verticalSampling: 1 },
      { horizontalSampling: 1, verticalSampling: 1 },
    ],
    restartIntervalMcu = 0,
    seed = "fixture",
  } = options;

  const frame = buildFrame(width, height, components);
  const coefficients = generateCoefficients(frame, seed);

  const dcTableSpec = buildDcTableSpec();
  const acTableSpec = buildAcTableSpec();

  const coding: ScanCodingSpec = {
    dcTableSpecs: [dcTableSpec],
    acTableSpecs: [acTableSpec],
    scanSelectors: frame.components.map((_, componentIndex) => ({
      componentIndex,
      dcTableId: 0,
      acTableId: 0,
    })),
  };

  const scanBytes = encodeScan(
    { frame, coefficients, restartInterval: restartIntervalMcu },
    coding,
    restartIntervalMcu,
  );

  const chunks: Uint8Array[] = [
    Uint8Array.of(MARKER_PREFIX, JPEG_MARKER.SOI),
    buildSegment(JPEG_MARKER.DQT, [
      0x00,
      ...new Array<number>(BLOCK_SIZE).fill(QUANTISATION_VALUE),
    ]),
    buildSegment(JPEG_MARKER.SOF0, [
      8,
      (height >> 8) & 0xff,
      height & 0xff,
      (width >> 8) & 0xff,
      width & 0xff,
      frame.components.length,
      ...frame.components.flatMap((component) => [
        component.id,
        (component.horizontalSampling << 4) | component.verticalSampling,
        component.quantizationTableId,
      ]),
    ]),
    buildHuffmanSegment(0, 0, dcTableSpec),
    buildHuffmanSegment(1, 0, acTableSpec),
  ];

  if (restartIntervalMcu > 0) {
    chunks.push(
      buildSegment(JPEG_MARKER.DRI, [
        (restartIntervalMcu >> 8) & 0xff,
        restartIntervalMcu & 0xff,
      ]),
    );
  }

  chunks.push(
    buildSegment(JPEG_MARKER.SOS, [
      frame.components.length,
      ...frame.components.flatMap((component) => [component.id, 0x00]),
      0,
      63,
      0,
    ]),
    scanBytes,
    Uint8Array.of(MARKER_PREFIX, JPEG_MARKER.EOI),
  );

  return { bytes: concatBytes(chunks), frame, coefficients, coding };
};
