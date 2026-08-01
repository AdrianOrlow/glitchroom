import { JPEG_MARKER, MARKER_PREFIX } from "@/constants/jpeg";
import {
  STANDARD_AC_CHROMINANCE,
  STANDARD_AC_LUMINANCE,
  STANDARD_DC_CHROMINANCE,
  STANDARD_DC_LUMINANCE,
} from "@/constants/jpegHuffman";
import type {
  DecodedScan,
  HuffmanTableSpec,
  JpegStructure,
  ScanCodingSpec,
} from "@/types/jpeg";
import { concatBytes } from "@/utils/binary/concatBytes";
import {
  collectSymbolHistogram,
  coversHistogram,
  type ScanHistogram,
} from "./collectSymbolHistogram";
import { decodeScan } from "./decodeScan";
import { encodeScan } from "./encodeScan";
import {
  buildAcTableSpec,
  buildDcTableSpec,
} from "./huffman/buildFlatTableSpec";
import { buildOptimizedTable } from "./huffman/buildOptimizedTable";
import { type JpegHeaders, parseJpegHeaders } from "./parseJpegHeaders";
import { resolveRestartIntervalForFrame } from "./resolveRestartInterval";
import { scanSegments } from "./scanSegments";

export type HuffmanTableMode = "standard" | "optimized";

export interface TranscodeOptions {
  tableMode?: HuffmanTableMode;
}

export interface CoefficientRewriteOptions extends TranscodeOptions {
  bandsPerRow?: number;
  mutate?: (decoded: DecodedScan, headers: JpegHeaders) => void;
}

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

const buildDriSegment = (intervalMcu: number): Uint8Array =>
  buildSegment(JPEG_MARKER.DRI, [
    (intervalMcu >> 8) & 0xff,
    intervalMcu & 0xff,
  ]);

const pickStandardSpec = (
  tableId: number,
  isDc: boolean,
  counts: Uint32Array | undefined,
): HuffmanTableSpec => {
  const reference = isDc
    ? tableId === 0
      ? STANDARD_DC_LUMINANCE
      : STANDARD_DC_CHROMINANCE
    : tableId === 0
      ? STANDARD_AC_LUMINANCE
      : STANDARD_AC_CHROMINANCE;

  if (counts === undefined || coversHistogram(counts, reference.symbols)) {
    return reference;
  }

  return isDc ? buildDcTableSpec() : buildAcTableSpec();
};

const buildCoding = (
  headers: JpegHeaders,
  histogram: ScanHistogram,
  mode: HuffmanTableMode,
): ScanCodingSpec => {
  const dcTableSpecs: (HuffmanTableSpec | undefined)[] = [];
  const acTableSpecs: (HuffmanTableSpec | undefined)[] = [];

  for (const selector of headers.scanSelectors) {
    dcTableSpecs[selector.dcTableId] =
      mode === "optimized"
        ? buildOptimizedTable(
            histogram.dc[selector.dcTableId] ?? new Uint32Array(256),
          )
        : pickStandardSpec(
            selector.dcTableId,
            true,
            histogram.dc[selector.dcTableId],
          );

    acTableSpecs[selector.acTableId] =
      mode === "optimized"
        ? buildOptimizedTable(
            histogram.ac[selector.acTableId] ?? new Uint32Array(256),
          )
        : pickStandardSpec(
            selector.acTableId,
            false,
            histogram.ac[selector.acTableId],
          );
  }

  return { dcTableSpecs, acTableSpecs, scanSelectors: headers.scanSelectors };
};

const buildHuffmanSegments = (coding: ScanCodingSpec): Uint8Array[] => {
  const segments: Uint8Array[] = [];
  const emitted = new Set<string>();

  for (const selector of coding.scanSelectors) {
    const dc = coding.dcTableSpecs[selector.dcTableId];
    const ac = coding.acTableSpecs[selector.acTableId];

    if (dc !== undefined && !emitted.has(`dc${selector.dcTableId}`)) {
      emitted.add(`dc${selector.dcTableId}`);
      segments.push(
        buildSegment(JPEG_MARKER.DHT, [
          selector.dcTableId,
          ...dc.counts,
          ...dc.symbols,
        ]),
      );
    }

    if (ac !== undefined && !emitted.has(`ac${selector.acTableId}`)) {
      emitted.add(`ac${selector.acTableId}`);
      segments.push(
        buildSegment(JPEG_MARKER.DHT, [
          0x10 | selector.acTableId,
          ...ac.counts,
          ...ac.symbols,
        ]),
      );
    }
  }

  return segments;
};

const rebuildHead = (
  bytes: Uint8Array,
  structure: JpegStructure,
  intervalMcu: number,
  coding: ScanCodingSpec,
): Uint8Array => {
  const chunks: Uint8Array[] = [];

  for (const segment of structure.segments) {
    const end = segment.payloadOffset + segment.payloadLength;

    if (
      segment.marker === JPEG_MARKER.DHT ||
      segment.marker === JPEG_MARKER.DRI
    ) {
      continue;
    }

    if (segment.marker === JPEG_MARKER.SOS) {
      chunks.push(...buildHuffmanSegments(coding));

      if (intervalMcu > 0) {
        chunks.push(buildDriSegment(intervalMcu));
      }

      chunks.push(bytes.subarray(segment.offset, end));
      break;
    }

    chunks.push(bytes.subarray(segment.offset, end));
  }

  return concatBytes(chunks);
};

export const transcodeRestartInterval = (
  bytes: Uint8Array,
  bandsPerRow: number,
  options: TranscodeOptions = {},
): Uint8Array => {
  return rewriteJpegCoefficients(bytes, {
    ...options,
    bandsPerRow,
  });
};

export const rewriteJpegCoefficients = (
  bytes: Uint8Array,
  options: CoefficientRewriteOptions = {},
): Uint8Array => {
  const { tableMode = "standard", bandsPerRow, mutate } = options;

  const structure = scanSegments(bytes);
  const headers = parseJpegHeaders(bytes, structure);

  if (!headers.baseline) {
    throw new Error(
      "Only baseline sequential JPEGs can be re-framed with restart markers — this file is progressive or arithmetic-coded.",
    );
  }

  const intervalMcu =
    bandsPerRow === undefined
      ? headers.restartInterval
      : resolveRestartIntervalForFrame(headers.frame, bandsPerRow);

  const decoded = decodeScan(bytes, structure, headers);
  mutate?.(decoded, headers);

  const histogram = collectSymbolHistogram(decoded, headers, intervalMcu);
  const coding = buildCoding(headers, histogram, tableMode);

  return concatBytes([
    rebuildHead(bytes, structure, intervalMcu, coding),
    encodeScan(decoded, coding, intervalMcu),
    bytes.subarray(structure.scan.end),
  ]);
};
