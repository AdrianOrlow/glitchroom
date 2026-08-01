import {
  isRestartMarker,
  JPEG_MARKER,
  MARKER_PREFIX,
  STANDALONE_MARKERS,
} from "@/constants/jpeg";
import type { JpegSegment, JpegStructure, ScanRange } from "@/types/jpeg";

const STUFFED_BYTE = 0x00;

const findScanEnd = (bytes: Uint8Array, start: number): number => {
  let cursor = start;

  while (cursor + 1 < bytes.length) {
    if (bytes[cursor] === MARKER_PREFIX) {
      const next = bytes[cursor + 1];
      const belongsToScan =
        next === STUFFED_BYTE ||
        next === MARKER_PREFIX ||
        isRestartMarker(next);

      if (!belongsToScan) {
        return cursor;
      }
    }

    cursor += 1;
  }

  return bytes.length;
};

export const scanSegments = (bytes: Uint8Array): JpegStructure => {
  if (
    bytes.length < 4 ||
    bytes[0] !== MARKER_PREFIX ||
    bytes[1] !== JPEG_MARKER.SOI
  ) {
    throw new Error("Not a JPEG file: it does not start with an SOI marker.");
  }

  const segments: JpegSegment[] = [];
  let scan: ScanRange | undefined;
  let offset = 0;

  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== MARKER_PREFIX) {
      offset += 1;
      continue;
    }

    const marker = bytes[offset + 1];

    if (marker === MARKER_PREFIX) {
      offset += 1;
      continue;
    }

    if (marker === STUFFED_BYTE) {
      offset += 2;
      continue;
    }

    if (STANDALONE_MARKERS.has(marker)) {
      segments.push({
        marker,
        offset,
        payloadOffset: offset + 2,
        payloadLength: 0,
      });
      offset += 2;

      if (marker === JPEG_MARKER.EOI) {
        break;
      }

      continue;
    }

    if (offset + 3 >= bytes.length) {
      throw new Error(
        `Truncated JPEG: marker 0xFF${marker.toString(16)} has no length field.`,
      );
    }

    const declaredLength = (bytes[offset + 2] << 8) | bytes[offset + 3];

    if (declaredLength < 2) {
      throw new Error(
        `Malformed JPEG: marker 0xFF${marker.toString(16)} declares a length of ${declaredLength}.`,
      );
    }

    const payloadOffset = offset + 4;
    const payloadLength = declaredLength - 2;

    segments.push({ marker, offset, payloadOffset, payloadLength });
    offset = payloadOffset + payloadLength;

    if (marker === JPEG_MARKER.SOS && scan === undefined) {
      const end = findScanEnd(bytes, offset);
      scan = { start: offset, end };
      offset = end;
    }
  }

  if (scan === undefined) {
    throw new Error("Malformed JPEG: no SOS marker, so there is no scan data.");
  }

  return { segments, scan };
};
