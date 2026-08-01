import {
  BLOCK_EDGE,
  BLOCK_SIZE,
  JPEG_MARKER,
  MARKER_PREFIX,
  STANDARD_CHROMINANCE_QUANT,
  STANDARD_LUMINANCE_QUANT,
  ZIGZAG_ORDER,
} from "@/constants/jpeg";
import type { FrameComponent, JpegFrame, ScanCodingSpec } from "@/types/jpeg";
import { concatBytes } from "@/utils/binary/concatBytes";
import { encodeScan } from "./encodeScan";
import { forwardDct, scaleQuantTable } from "./forwardDct";
import {
  buildAcTableSpec,
  buildDcTableSpec,
} from "./huffman/buildFlatTableSpec";

const LUMA_SAMPLING = 2;
const DEFAULT_QUALITY = 82;

export interface EncodeJpegOptions {
  quality?: number;
  restartIntervalMcu?: number;
}

const clamp = (value: number, limit: number): number =>
  value < 0 ? 0 : value > limit ? limit : value;

interface Planes {
  luma: Float64Array;
  blue: Float64Array;
  red: Float64Array;
  chromaWidth: number;
  chromaHeight: number;
}

const toPlanes = (
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): Planes => {
  const luma = new Float64Array(width * height);
  const chromaWidth = Math.ceil(width / 2);
  const chromaHeight = Math.ceil(height / 2);
  const blue = new Float64Array(chromaWidth * chromaHeight);
  const red = new Float64Array(chromaWidth * chromaHeight);
  const weights = new Float64Array(chromaWidth * chromaHeight);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const r = rgba[offset];
      const g = rgba[offset + 1];
      const b = rgba[offset + 2];

      luma[y * width + x] = 0.299 * r + 0.587 * g + 0.114 * b;

      const chromaIndex = Math.floor(y / 2) * chromaWidth + Math.floor(x / 2);

      blue[chromaIndex] += -0.168_736 * r - 0.331_264 * g + 0.5 * b + 128;
      red[chromaIndex] += 0.5 * r - 0.418_688 * g - 0.081_312 * b + 128;
      weights[chromaIndex] += 1;
    }
  }

  for (let index = 0; index < weights.length; index += 1) {
    const weight = weights[index] === 0 ? 1 : weights[index];

    blue[index] /= weight;
    red[index] /= weight;
  }

  return { luma, blue, red, chromaWidth, chromaHeight };
};

const buildFrame = (width: number, height: number): JpegFrame => {
  const mcusPerLine = Math.ceil(width / (BLOCK_EDGE * LUMA_SAMPLING));
  const mcusPerColumn = Math.ceil(height / (BLOCK_EDGE * LUMA_SAMPLING));

  const components: FrameComponent[] = [
    {
      id: 1,
      horizontalSampling: LUMA_SAMPLING,
      verticalSampling: LUMA_SAMPLING,
      quantizationTableId: 0,
      blocksPerMcu: LUMA_SAMPLING * LUMA_SAMPLING,
      blocksPerLine: mcusPerLine * LUMA_SAMPLING,
      blocksPerColumn: mcusPerColumn * LUMA_SAMPLING,
    },
    ...[2, 3].map((id) => ({
      id,
      horizontalSampling: 1,
      verticalSampling: 1,
      quantizationTableId: 1,
      blocksPerMcu: 1,
      blocksPerLine: mcusPerLine,
      blocksPerColumn: mcusPerColumn,
    })),
  ];

  return {
    precision: 8,
    width,
    height,
    components,
    maxHorizontalSampling: LUMA_SAMPLING,
    maxVerticalSampling: LUMA_SAMPLING,
    mcusPerLine,
    mcusPerColumn,
    totalMcus: mcusPerLine * mcusPerColumn,
  };
};

const encodePlane = (
  plane: Float64Array,
  planeWidth: number,
  planeHeight: number,
  component: FrameComponent,
  quantTable: Uint8Array,
): Int16Array => {
  const coefficients = new Int16Array(
    component.blocksPerLine * component.blocksPerColumn * BLOCK_SIZE,
  );
  const samples = new Float64Array(BLOCK_SIZE);
  const transformed = new Float64Array(BLOCK_SIZE);

  for (let blockRow = 0; blockRow < component.blocksPerColumn; blockRow += 1) {
    for (let blockCol = 0; blockCol < component.blocksPerLine; blockCol += 1) {
      for (let y = 0; y < BLOCK_EDGE; y += 1) {
        const sourceY = clamp(blockRow * BLOCK_EDGE + y, planeHeight - 1);

        for (let x = 0; x < BLOCK_EDGE; x += 1) {
          const sourceX = clamp(blockCol * BLOCK_EDGE + x, planeWidth - 1);

          samples[y * BLOCK_EDGE + x] =
            plane[sourceY * planeWidth + sourceX] - 128;
        }
      }

      forwardDct(samples, transformed);

      const offset =
        (blockRow * component.blocksPerLine + blockCol) * BLOCK_SIZE;

      for (let index = 0; index < BLOCK_SIZE; index += 1) {
        const natural = ZIGZAG_ORDER[index];

        coefficients[offset + index] = Math.round(
          transformed[natural] / quantTable[natural],
        );
      }
    }
  }

  return coefficients;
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

export const encodeJpeg = (
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: EncodeJpegOptions = {},
): Uint8Array => {
  const { quality = DEFAULT_QUALITY, restartIntervalMcu = 0 } = options;

  if (width <= 0 || height <= 0) {
    throw new Error("Cannot encode a JPEG with a zero dimension.");
  }

  const frame = buildFrame(width, height);
  const planes = toPlanes(rgba, width, height);

  const lumaQuant = scaleQuantTable(STANDARD_LUMINANCE_QUANT, quality);
  const chromaQuant = scaleQuantTable(STANDARD_CHROMINANCE_QUANT, quality);

  const coefficients = [
    encodePlane(planes.luma, width, height, frame.components[0], lumaQuant),
    encodePlane(
      planes.blue,
      planes.chromaWidth,
      planes.chromaHeight,
      frame.components[1],
      chromaQuant,
    ),
    encodePlane(
      planes.red,
      planes.chromaWidth,
      planes.chromaHeight,
      frame.components[2],
      chromaQuant,
    ),
  ];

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

  const toQuantPayload = (id: number, table: Uint8Array): number[] => [
    id,
    ...ZIGZAG_ORDER.map((natural) => table[natural]),
  ];

  const chunks: Uint8Array[] = [
    Uint8Array.of(MARKER_PREFIX, JPEG_MARKER.SOI),
    buildSegment(JPEG_MARKER.DQT, toQuantPayload(0, lumaQuant)),
    buildSegment(JPEG_MARKER.DQT, toQuantPayload(1, chromaQuant)),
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
    buildSegment(JPEG_MARKER.DHT, [
      0x00,
      ...dcTableSpec.counts,
      ...dcTableSpec.symbols,
    ]),
    buildSegment(JPEG_MARKER.DHT, [
      0x10,
      ...acTableSpec.counts,
      ...acTableSpec.symbols,
    ]),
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

  return concatBytes(chunks);
};
