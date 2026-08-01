import { concatBytes } from "@/utils/binary/concatBytes";

const PNG_SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);

  for (let index = 0; index < 256; index += 1) {
    let value = index;

    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xed_b8_83_20 ^ (value >>> 1) : value >>> 1;
    }

    table[index] = value >>> 0;
  }

  return table;
})();

const crc32 = (bytes: Uint8Array): number => {
  let crc = 0xff_ff_ff_ff;

  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xff_ff_ff_ff) >>> 0;
};

const buildChunk = (type: string, data: Uint8Array): Uint8Array => {
  const typeBytes = new TextEncoder().encode(type);
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);

  view.setUint32(0, data.length);
  chunk.set(typeBytes, 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(concatBytes([typeBytes, data])));

  return chunk;
};

const buildTextChunk = (keyword: string, text: string): Uint8Array => {
  const encoder = new TextEncoder();

  return buildChunk(
    "tEXt",
    concatBytes([
      encoder.encode(keyword),
      Uint8Array.of(0),
      encoder.encode(text),
    ]),
  );
};

const isPng = (bytes: Uint8Array): boolean =>
  PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);

const findFirstIdat = (bytes: Uint8Array): number | undefined => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = PNG_SIGNATURE.length;

  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7],
    );

    if (type === "IDAT") {
      return offset;
    }

    const next = offset + 12 + length;

    if (next <= offset || next > bytes.length) {
      return undefined;
    }

    offset = next;
  }

  return undefined;
};

export interface PngMetadata {
  software: string;
  exif?: Uint8Array;
}

export const embedPngMetadata = (
  bytes: Uint8Array,
  metadata: PngMetadata,
): Uint8Array => {
  if (!isPng(bytes)) {
    return bytes;
  }

  const insertAt = findFirstIdat(bytes);

  if (insertAt === undefined) {
    return bytes;
  }

  const chunks: Uint8Array[] = [buildTextChunk("Software", metadata.software)];

  if (metadata.exif !== undefined && metadata.exif.length > 0) {
    chunks.push(buildChunk("eXIf", metadata.exif));
  }

  return concatBytes([
    bytes.subarray(0, insertAt),
    ...chunks,
    bytes.subarray(insertAt),
  ]);
};
