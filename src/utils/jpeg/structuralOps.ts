import { isRestartMarker, MARKER_PREFIX } from "@/constants/jpeg";
import type { JpegFrame, ScanRange } from "@/types/jpeg";
import type { ParamsOfKind } from "@/types/pipeline";
import { findScanRange } from "./findScanRange";
import { parseJpegHeaders } from "./parseJpegHeaders";
import { resolveScanOffset, resolveScanSpan } from "./resolveScanOffset";
import { sanitizeScanBytes } from "./sanitizeScanBytes";
import { scanSegments } from "./scanSegments";

export interface StructuralResult {
  bytes: Uint8Array;
  demoted: number;
}

interface RestartPayload {
  start: number;
  end: number;
}

const INTERLEAVE_REFERENCE_WIDTH = 320;

const findRestartPayloads = (
  bytes: Uint8Array,
  scan: ScanRange,
): { payloads: RestartPayload[]; markerOffsets: Set<number> } => {
  const payloads: RestartPayload[] = [];
  const markerOffsets = new Set<number>();
  let payloadStart = scan.start;
  let offset = scan.start;

  while (offset + 1 < scan.end) {
    if (bytes[offset] !== MARKER_PREFIX) {
      offset += 1;
      continue;
    }

    const next = bytes[offset + 1];

    if (next === 0x00) {
      offset += 2;
      continue;
    }

    if (isRestartMarker(next)) {
      payloads.push({ start: payloadStart, end: offset });
      markerOffsets.add(offset);
      payloadStart = offset + 2;
      offset += 2;
      continue;
    }

    offset += 1;
  }

  payloads.push({ start: payloadStart, end: scan.end });

  return { payloads, markerOffsets };
};

const resolveReferenceGrid = (
  frame: JpegFrame,
  restartInterval: number,
  bandsPerRow?: number,
): { columns: number; rows: number } => {
  const referenceHeight = Math.max(
    1,
    Math.round(
      (INTERLEAVE_REFERENCE_WIDTH * frame.height) / Math.max(frame.width, 1),
    ),
  );
  const mcuHeight = 8 * frame.maxVerticalSampling;

  return {
    columns: Math.max(
      1,
      Math.round(bandsPerRow ?? frame.mcusPerLine / restartInterval),
    ),
    rows: Math.max(1, Math.ceil(referenceHeight / mcuHeight)),
  };
};

const groupPayloadsByReferenceCell = (
  payloads: readonly RestartPayload[],
  frame: JpegFrame,
  restartInterval: number,
  columns: number,
  rows: number,
): number[][] => {
  const groups = Array.from({ length: columns * rows }, () => [] as number[]);

  for (let index = 0; index < payloads.length; index += 1) {
    const firstMcu = index * restartInterval;

    if (firstMcu >= frame.totalMcus) {
      break;
    }

    const mcuX = firstMcu % frame.mcusPerLine;
    const mcuY = Math.floor(firstMcu / frame.mcusPerLine);
    const column = Math.min(
      columns - 1,
      Math.floor((mcuX * columns) / frame.mcusPerLine),
    );
    const row = Math.min(
      rows - 1,
      Math.floor((mcuY * rows) / frame.mcusPerColumn),
    );

    groups[row * columns + column].push(index);
  }

  return groups;
};

const activeReferenceCells = (
  frame: JpegFrame,
  columns: number,
  rows: number,
): ReadonlySet<number> => {
  const referenceMcusPerLine = Math.max(
    1,
    Math.ceil(INTERLEAVE_REFERENCE_WIDTH / (8 * frame.maxHorizontalSampling)),
  );
  const referenceRestartInterval = Math.max(
    1,
    Math.round(referenceMcusPerLine / columns),
  );
  const totalReferenceMcus = referenceMcusPerLine * rows;
  const active = new Set<number>();

  for (
    let firstMcu = 0;
    firstMcu < totalReferenceMcus;
    firstMcu += referenceRestartInterval
  ) {
    const mcuX = firstMcu % referenceMcusPerLine;
    const mcuY = Math.floor(firstMcu / referenceMcusPerLine);
    const column = Math.min(
      columns - 1,
      Math.floor((mcuX * columns) / referenceMcusPerLine),
    );
    const row = Math.min(rows - 1, mcuY);

    active.add(row * columns + column);
  }

  return active;
};

const swapPayloadInteriors = (
  bytes: Uint8Array,
  first: RestartPayload,
  second: RestartPayload,
): void => {
  const sharedLength = Math.min(
    first.end - first.start,
    second.end - second.start,
  );

  if (sharedLength < 4) {
    return;
  }

  const from = Math.floor(sharedLength / 4);
  const to = Math.max(from + 1, Math.floor((sharedLength * 3) / 4));

  for (let index = from; index < to; index += 1) {
    const left = first.start + index;
    const right = second.start + index;
    const value = bytes[left];
    bytes[left] = bytes[right];
    bytes[right] = value;
  }
};

const sanitizeWithFixedRestartMarkers = (
  bytes: Uint8Array,
  scan: ScanRange,
  markerOffsets: ReadonlySet<number>,
): number => {
  let demoted = 0;

  for (let offset = scan.start; offset < scan.end; offset += 1) {
    if (bytes[offset] !== MARKER_PREFIX) {
      continue;
    }

    if (markerOffsets.has(offset)) {
      offset += 1;
      continue;
    }

    if (bytes[offset + 1] === 0x00) {
      offset += 1;
      continue;
    }

    bytes[offset] = 0xfe;
    demoted += 1;
  }

  return demoted;
};

const interleaveRestartPayloads = (
  bytes: Uint8Array,
  params: ParamsOfKind<"jpeg.interleave">,
  scan: ScanRange,
  bandsPerRow?: number,
): StructuralResult | undefined => {
  const structure = scanSegments(bytes);
  const headers = parseJpegHeaders(bytes, structure);

  if (headers.restartInterval <= 0) {
    return undefined;
  }

  const { payloads, markerOffsets } = findRestartPayloads(bytes, scan);

  if (payloads.length < 2) {
    return undefined;
  }

  const { columns, rows } = resolveReferenceGrid(
    headers.frame,
    headers.restartInterval,
    bandsPerRow,
  );
  const groups = groupPayloadsByReferenceCell(
    payloads,
    headers.frame,
    headers.restartInterval,
    columns,
    rows,
  );
  const activeCells = activeReferenceCells(headers.frame, columns, rows);
  const cellCount = groups.length;
  const first = Math.min(
    cellCount - 1,
    Math.floor((cellCount * params.firstStart) / 100),
  );
  const second = Math.min(
    cellCount - 1,
    Math.floor((cellCount * params.secondStart) / 100),
  );
  const span = Math.min(
    Math.floor((cellCount * params.length) / 100),
    cellCount - first,
    cellCount - second,
    Math.abs(first - second),
  );

  if (span <= 0) {
    return { bytes, demoted: 0 };
  }

  const chunkSize = Math.max(1, Math.floor(span / (params.chunks ?? 8)));

  for (let offset = chunkSize; offset < span; offset += chunkSize * 2) {
    const chunk = Math.min(chunkSize, span - offset);

    for (let index = 0; index < chunk; index += 1) {
      const firstCell = first + offset + index;
      const secondCell = second + offset + index;

      if (!activeCells.has(firstCell) || !activeCells.has(secondCell)) {
        continue;
      }

      const firstGroup = groups[firstCell];
      const secondGroup = groups[secondCell];
      const pairs = Math.min(firstGroup.length, secondGroup.length);

      for (let pair = 0; pair < pairs; pair += 1) {
        const firstPayload = payloads[firstGroup[pair]];
        const secondPayload = payloads[secondGroup[pair]];
        swapPayloadInteriors(bytes, firstPayload, secondPayload);
      }
    }
  }

  return {
    bytes,
    demoted: sanitizeWithFixedRestartMarkers(bytes, scan, markerOffsets),
  };
};

export const reverseRange = (
  bytes: Uint8Array,
  params: ParamsOfKind<"jpeg.reverse">,
  scanRange?: ScanRange,
): StructuralResult => {
  const scan = scanRange ?? findScanRange(bytes);
  const { from, to } = resolveScanSpan(
    scan,
    params.rangeStart,
    params.rangeEnd,
  );

  for (let left = from, right = to - 1; left < right; left += 1, right -= 1) {
    const swap = bytes[left];
    bytes[left] = bytes[right];
    bytes[right] = swap;
  }

  return { bytes, demoted: sanitizeScanBytes(bytes, scan) };
};

export const duplicateBlock = (
  bytes: Uint8Array,
  params: ParamsOfKind<"jpeg.duplicate">,
  scanRange?: ScanRange,
): StructuralResult => {
  const scan = scanRange ?? findScanRange(bytes);
  const source = resolveScanOffset(scan, params.sourceStart);
  const target = resolveScanOffset(scan, params.targetStart);
  const scanLength = scan.end - scan.start;
  const blockLength = Math.floor((scanLength * params.length) / 100);

  const copyLength = Math.min(
    blockLength,
    scan.end - source,
    scan.end - target,
  );

  if (copyLength > 0) {
    bytes.copyWithin(target, source, source + copyLength);
  }

  return { bytes, demoted: sanitizeScanBytes(bytes, scan) };
};

export const interleaveRanges = (
  bytes: Uint8Array,
  params: ParamsOfKind<"jpeg.interleave">,
  scanRange?: ScanRange,
  bandsPerRow?: number,
): StructuralResult => {
  const scan = scanRange ?? findScanRange(bytes);
  const restartAware = interleaveRestartPayloads(
    bytes,
    params,
    scan,
    bandsPerRow,
  );

  if (restartAware !== undefined) {
    return restartAware;
  }

  const first = resolveScanOffset(scan, params.firstStart);
  const second = resolveScanOffset(scan, params.secondStart);
  const scanLength = scan.end - scan.start;

  const span = Math.min(
    Math.floor((scanLength * params.length) / 100),
    scan.end - first,
    scan.end - second,
    Math.abs(first - second),
  );

  const chunkSize =
    params.chunks === undefined
      ? (params.chunkBytes ?? 1)
      : Math.max(1, Math.floor(span / params.chunks));

  for (let offset = chunkSize; offset < span; offset += chunkSize * 2) {
    const chunk = Math.min(chunkSize, span - offset);

    for (let index = 0; index < chunk; index += 1) {
      const left = first + offset + index;
      const right = second + offset + index;
      const swap = bytes[left];
      bytes[left] = bytes[right];
      bytes[right] = swap;
    }
  }

  return { bytes, demoted: sanitizeScanBytes(bytes, scan) };
};
