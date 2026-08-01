import { BASELINE_SOF_MARKERS, JPEG_MARKER } from "@/constants/jpeg";
import type {
  FrameComponent,
  HuffmanTableSpec,
  JpegFrame,
  JpegSegment,
  JpegStructure,
  ScanCodingSpec,
  ScanComponentSelector,
} from "@/types/jpeg";

const HUFFMAN_COUNT_LENGTH = 16;
const SAMPLES_PER_BLOCK_EDGE = 8;

export interface JpegHeaders extends ScanCodingSpec {
  frame: JpegFrame;
  quantizationTables: (Uint16Array | undefined)[];
  restartInterval: number;
  driSegment: JpegSegment | undefined;
  sosSegment: JpegSegment;
  baseline: boolean;
}

const parseQuantizationSegment = (
  bytes: Uint8Array,
  segment: JpegSegment,
  tables: (Uint16Array | undefined)[],
): void => {
  const end = segment.payloadOffset + segment.payloadLength;
  let offset = segment.payloadOffset;

  while (offset < end) {
    const descriptor = bytes[offset];
    const precision = descriptor >> 4;
    const tableId = descriptor & 0x0f;
    const bytesPerValue = precision === 0 ? 1 : 2;
    const values = new Uint16Array(64);
    offset += 1;

    if (tableId > 3 || precision > 1 || offset + 64 * bytesPerValue > end) {
      throw new Error("Malformed JPEG: invalid quantization table.");
    }

    for (let index = 0; index < values.length; index += 1) {
      values[index] =
        bytesPerValue === 1
          ? bytes[offset]
          : (bytes[offset] << 8) | bytes[offset + 1];
      offset += bytesPerValue;
    }

    tables[tableId] = values;
  }
};

const readUint16 = (bytes: Uint8Array, offset: number): number =>
  (bytes[offset] << 8) | bytes[offset + 1];

const isStartOfFrame = (marker: number): boolean =>
  marker >= JPEG_MARKER.SOF0 &&
  marker <= JPEG_MARKER.SOF15 &&
  marker !== JPEG_MARKER.DHT &&
  marker !== 0xc8 &&
  marker !== 0xcc;

const parseFrame = (bytes: Uint8Array, segment: JpegSegment): JpegFrame => {
  const base = segment.payloadOffset;
  const precision = bytes[base];
  const height = readUint16(bytes, base + 1);
  const width = readUint16(bytes, base + 3);
  const componentCount = bytes[base + 5];

  if (width === 0 || height === 0) {
    throw new Error("Malformed JPEG: the frame declares a zero dimension.");
  }

  const rawComponents = Array.from({ length: componentCount }, (_, index) => {
    const offset = base + 6 + index * 3;
    const sampling = bytes[offset + 1];

    return {
      id: bytes[offset],
      horizontalSampling: componentCount === 1 ? 1 : sampling >> 4,
      verticalSampling: componentCount === 1 ? 1 : sampling & 0x0f,
      quantizationTableId: bytes[offset + 2],
    };
  });

  if (
    rawComponents.some(
      (component) =>
        component.horizontalSampling === 0 || component.verticalSampling === 0,
    )
  ) {
    throw new Error("Malformed JPEG: a component declares zero sampling.");
  }

  const maxHorizontalSampling = Math.max(
    ...rawComponents.map((component) => component.horizontalSampling),
  );
  const maxVerticalSampling = Math.max(
    ...rawComponents.map((component) => component.verticalSampling),
  );

  const mcusPerLine = Math.ceil(
    width / (SAMPLES_PER_BLOCK_EDGE * maxHorizontalSampling),
  );
  const mcusPerColumn = Math.ceil(
    height / (SAMPLES_PER_BLOCK_EDGE * maxVerticalSampling),
  );

  const components: FrameComponent[] = rawComponents.map((component) => ({
    ...component,
    blocksPerMcu: component.horizontalSampling * component.verticalSampling,
    blocksPerLine: mcusPerLine * component.horizontalSampling,
    blocksPerColumn: mcusPerColumn * component.verticalSampling,
  }));

  return {
    precision,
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

const parseHuffmanSegment = (
  bytes: Uint8Array,
  segment: JpegSegment,
  dcTableSpecs: (HuffmanTableSpec | undefined)[],
  acTableSpecs: (HuffmanTableSpec | undefined)[],
): void => {
  const end = segment.payloadOffset + segment.payloadLength;
  let offset = segment.payloadOffset;

  while (offset < end) {
    const tableClass = bytes[offset] >> 4;
    const tableId = bytes[offset] & 0x0f;
    const counts = bytes.slice(offset + 1, offset + 1 + HUFFMAN_COUNT_LENGTH);

    let symbolCount = 0;

    for (const count of counts) {
      symbolCount += count;
    }

    const symbolsOffset = offset + 1 + HUFFMAN_COUNT_LENGTH;
    const spec: HuffmanTableSpec = {
      counts,
      symbols: bytes.slice(symbolsOffset, symbolsOffset + symbolCount),
    };

    if (tableId > 3) {
      throw new Error(
        `Malformed JPEG: Huffman table id ${tableId} is out of range.`,
      );
    }

    if (tableClass === 0) {
      dcTableSpecs[tableId] = spec;
    } else {
      acTableSpecs[tableId] = spec;
    }

    offset = symbolsOffset + symbolCount;
  }
};

const parseScanSelectors = (
  bytes: Uint8Array,
  segment: JpegSegment,
  frame: JpegFrame,
): ScanComponentSelector[] => {
  const base = segment.payloadOffset;
  const componentCount = bytes[base];

  return Array.from({ length: componentCount }, (_, index) => {
    const offset = base + 1 + index * 2;
    const componentId = bytes[offset];
    const tableIds = bytes[offset + 1];
    const componentIndex = frame.components.findIndex(
      (component) => component.id === componentId,
    );

    if (componentIndex < 0) {
      throw new Error(
        `Malformed JPEG: the scan references component ${componentId}, which the frame does not declare.`,
      );
    }

    return {
      componentIndex,
      dcTableId: tableIds >> 4,
      acTableId: tableIds & 0x0f,
    };
  });
};

export const parseJpegHeaders = (
  bytes: Uint8Array,
  structure: JpegStructure,
): JpegHeaders => {
  const dcTableSpecs: (HuffmanTableSpec | undefined)[] = [];
  const acTableSpecs: (HuffmanTableSpec | undefined)[] = [];
  const quantizationTables: (Uint16Array | undefined)[] = [];

  let frame: JpegFrame | undefined;
  let baseline = false;
  let restartInterval = 0;
  let driSegment: JpegSegment | undefined;
  let sosSegment: JpegSegment | undefined;

  for (const segment of structure.segments) {
    if (isStartOfFrame(segment.marker)) {
      baseline = BASELINE_SOF_MARKERS.has(segment.marker);
      frame = parseFrame(bytes, segment);
      continue;
    }

    if (segment.marker === JPEG_MARKER.DHT) {
      parseHuffmanSegment(bytes, segment, dcTableSpecs, acTableSpecs);
      continue;
    }

    if (segment.marker === JPEG_MARKER.DQT) {
      parseQuantizationSegment(bytes, segment, quantizationTables);
      continue;
    }

    if (segment.marker === JPEG_MARKER.DRI) {
      driSegment = segment;
      restartInterval = readUint16(bytes, segment.payloadOffset);
      continue;
    }

    if (segment.marker === JPEG_MARKER.SOS && sosSegment === undefined) {
      sosSegment = segment;
    }
  }

  if (frame === undefined) {
    throw new Error("Malformed JPEG: no start-of-frame marker.");
  }

  if (sosSegment === undefined) {
    throw new Error("Malformed JPEG: no start-of-scan marker.");
  }

  if (frame.precision !== 8) {
    throw new Error(
      `Unsupported JPEG: ${frame.precision}-bit precision, expected 8.`,
    );
  }

  return {
    frame,
    quantizationTables,
    baseline,
    dcTableSpecs,
    acTableSpecs,
    scanSelectors: parseScanSelectors(bytes, sosSegment, frame),
    restartInterval,
    driSegment,
    sosSegment,
  };
};
