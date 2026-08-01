import { SOFTWARE_CREDIT } from "@/constants/branding";
import { concatBytes } from "@/utils/binary/concatBytes";
import { embedPngMetadata } from "./embedPngMetadata";

const SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);

const chunk = (type: string, data: Uint8Array): Uint8Array => {
  const bytes = new Uint8Array(12 + data.length);
  const view = new DataView(bytes.buffer);

  view.setUint32(0, data.length);
  bytes.set(new TextEncoder().encode(type), 4);
  bytes.set(data, 8);

  return bytes;
};

const buildPng = (): Uint8Array =>
  concatBytes([
    SIGNATURE,
    chunk("IHDR", new Uint8Array(13)),
    chunk("IDAT", Uint8Array.of(1, 2, 3)),
    chunk("IEND", new Uint8Array(0)),
  ]);

const readChunks = (bytes: Uint8Array): string[] => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const types: string[] = [];
  let offset = SIGNATURE.length;

  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset);
    types.push(
      String.fromCharCode(
        bytes[offset + 4],
        bytes[offset + 5],
        bytes[offset + 6],
        bytes[offset + 7],
      ),
    );
    offset += 12 + length;
  }

  return types;
};

const dataOf = (bytes: Uint8Array, type: string): Uint8Array | undefined => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = SIGNATURE.length;

  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset);
    const found = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7],
    );

    if (found === type) {
      return bytes.slice(offset + 8, offset + 8 + length);
    }

    offset += 12 + length;
  }

  return undefined;
};

const crc32 = (bytes: Uint8Array): number => {
  let crc = 0xff_ff_ff_ff;

  for (const byte of bytes) {
    crc ^= byte;

    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xed_b8_83_20 : crc >>> 1;
    }
  }

  return (crc ^ 0xff_ff_ff_ff) >>> 0;
};

describe("embedPngMetadata", () => {
  describe("when a PNG is exported", () => {
    it("records the software as a text chunk", () => {
      const result = embedPngMetadata(buildPng(), {
        software: SOFTWARE_CREDIT,
      });
      const text = dataOf(result, "tEXt");

      expect(new TextDecoder().decode(text)).toBe(
        `Software\0${SOFTWARE_CREDIT}`,
      );
    });

    it("writes the new chunks before the image data", () => {
      const result = embedPngMetadata(buildPng(), {
        software: SOFTWARE_CREDIT,
        exif: Uint8Array.of(0x49, 0x49, 42, 0),
      });

      expect(readChunks(result)).toEqual([
        "IHDR",
        "tEXt",
        "eXIf",
        "IDAT",
        "IEND",
      ]);
    });

    it("carries the source EXIF across, which the re-encode had dropped", () => {
      const exif = Uint8Array.of(0x49, 0x49, 42, 0, 8, 0, 0, 0);
      const result = embedPngMetadata(buildPng(), {
        software: SOFTWARE_CREDIT,
        exif,
      });

      expect(Array.from(dataOf(result, "eXIf") ?? [])).toEqual(
        Array.from(exif),
      );
    });

    it("writes a checksum a decoder will accept", () => {
      const result = embedPngMetadata(buildPng(), {
        software: SOFTWARE_CREDIT,
      });
      const view = new DataView(result.buffer);
      let offset = SIGNATURE.length;

      while (offset + 8 <= result.length) {
        const length = view.getUint32(offset);
        const type = result.slice(offset + 4, offset + 8);

        if (String.fromCharCode(...type) === "tEXt") {
          const data = result.slice(offset + 8, offset + 8 + length);
          expect(view.getUint32(offset + 8 + length)).toBe(
            crc32(concatBytes([type, data])),
          );
          return;
        }

        offset += 12 + length;
      }

      throw new Error("no tEXt chunk was written");
    });

    it("omits the EXIF chunk when there was none to carry", () => {
      const result = embedPngMetadata(buildPng(), {
        software: SOFTWARE_CREDIT,
      });

      expect(readChunks(result)).not.toContain("eXIf");
    });
  });

  describe("when the buffer is not a PNG", () => {
    it("returns it untouched rather than corrupting the export", () => {
      const notPng = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0);
      const result = embedPngMetadata(notPng, { software: SOFTWARE_CREDIT });

      expect(Array.from(result)).toEqual(Array.from(notPng));
    });
  });
});
