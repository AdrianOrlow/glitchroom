import { appendSoftwareCredit } from "@/constants/branding";
import { JPEG_MARKER, MARKER_PREFIX } from "@/constants/jpeg";
import { concatBytes } from "@/utils/binary/concatBytes";
import { scanSegments } from "@/utils/jpeg/scanSegments";
import {
  createTiffWithAsciiTag,
  parseTiff,
  readAsciiTag,
  serializeTiff,
  setAsciiTag,
  TIFF_TAG,
} from "./tiff";

const EXIF_HEADER = Uint8Array.of(0x45, 0x78, 0x69, 0x66, 0, 0);
const MAX_SEGMENT_PAYLOAD = 65_533;
const APP1 = JPEG_MARKER.APP0 + 1;

const startsWithExifHeader = (bytes: Uint8Array, offset: number): boolean =>
  EXIF_HEADER.every((byte, index) => bytes[offset + index] === byte);

interface ExifSegment {
  offset: number;
  end: number;
  tiff: Uint8Array;
}

export const findExifSegment = (bytes: Uint8Array): ExifSegment | undefined => {
  for (const segment of scanSegments(bytes).segments) {
    if (segment.marker !== APP1) {
      continue;
    }

    if (!startsWithExifHeader(bytes, segment.payloadOffset)) {
      continue;
    }

    const end = segment.payloadOffset + segment.payloadLength;

    return {
      offset: segment.offset,
      end,
      tiff: bytes.subarray(segment.payloadOffset + EXIF_HEADER.length, end),
    };
  }

  return undefined;
};

export const readExifTiff = (bytes: Uint8Array): Uint8Array | undefined => {
  try {
    return findExifSegment(bytes)?.tiff;
  } catch {
    return undefined;
  }
};

const buildApp1 = (tiff: Uint8Array): Uint8Array => {
  const payload = concatBytes([EXIF_HEADER, tiff]);
  const declaredLength = payload.length + 2;

  return concatBytes([
    Uint8Array.of(
      MARKER_PREFIX,
      APP1,
      (declaredLength >> 8) & 0xff,
      declaredLength & 0xff,
    ),
    payload,
  ]);
};

export const stampSoftwareIntoTiff = (
  tiff: Uint8Array,
): Uint8Array | undefined => {
  const parsed = parseTiff(tiff);

  if (parsed === undefined) {
    return undefined;
  }

  const software = appendSoftwareCredit(
    readAsciiTag(parsed, TIFF_TAG.SOFTWARE),
  );

  return serializeTiff(setAsciiTag(parsed, TIFF_TAG.SOFTWARE, software));
};

export const resolveSoftwareCredit = (tiff?: Uint8Array): string => {
  const parsed = tiff === undefined ? undefined : parseTiff(tiff);

  return appendSoftwareCredit(
    parsed === undefined ? undefined : readAsciiTag(parsed, TIFF_TAG.SOFTWARE),
  );
};

export const embedExifSoftware = (bytes: Uint8Array): Uint8Array => {
  const existing = findExifSegment(bytes);

  if (existing === undefined) {
    const tiff = serializeTiff(
      createTiffWithAsciiTag(TIFF_TAG.SOFTWARE, appendSoftwareCredit()),
    );
    const segment = buildApp1(tiff);

    if (segment.length - 4 > MAX_SEGMENT_PAYLOAD) {
      return bytes;
    }

    return concatBytes([bytes.subarray(0, 2), segment, bytes.subarray(2)]);
  }

  const stamped = stampSoftwareIntoTiff(existing.tiff);

  if (stamped === undefined) {
    return bytes;
  }

  const segment = buildApp1(stamped);

  if (segment.length - 4 > MAX_SEGMENT_PAYLOAD) {
    return bytes;
  }

  return concatBytes([
    bytes.subarray(0, existing.offset),
    segment,
    bytes.subarray(existing.end),
  ]);
};
