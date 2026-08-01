import { JPEG_MARKER, MARKER_PREFIX } from "@/constants/jpeg";
import { concatBytes } from "@/utils/binary/concatBytes";
import { scanSegments } from "./scanSegments";

const XMP_HEADER = "http://ns.adobe.com/xap/1.0/\0";
const MAX_SEGMENT_PAYLOAD = 65_533;

const isApplicationSegment = (marker: number): boolean =>
  marker >= JPEG_MARKER.APP0 && marker <= JPEG_MARKER.APP15;

export const embedXmp = (bytes: Uint8Array, packet: string): Uint8Array => {
  const payload = new TextEncoder().encode(`${XMP_HEADER}${packet}`);

  if (payload.length > MAX_SEGMENT_PAYLOAD) {
    throw new Error(
      `The XMP packet is ${payload.length} bytes, over the ${MAX_SEGMENT_PAYLOAD}-byte limit for one segment.`,
    );
  }

  const { segments } = scanSegments(bytes);

  let insertAt = 2;

  for (const segment of segments) {
    if (segment.marker === JPEG_MARKER.SOI) {
      continue;
    }

    if (!isApplicationSegment(segment.marker)) {
      break;
    }

    insertAt = segment.payloadOffset + segment.payloadLength;
  }

  const declaredLength = payload.length + 2;
  const header = Uint8Array.of(
    MARKER_PREFIX,
    JPEG_MARKER.APP0 + 1,
    (declaredLength >> 8) & 0xff,
    declaredLength & 0xff,
  );

  return concatBytes([
    bytes.subarray(0, insertAt),
    header,
    payload,
    bytes.subarray(insertAt),
  ]);
};
