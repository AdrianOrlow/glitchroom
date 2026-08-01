import {
  BLOCK_SIZE,
  STANDARD_CHROMINANCE_QUANT,
  STANDARD_LUMINANCE_QUANT,
  ZIGZAG_ORDER,
} from "@/constants/jpeg";
import { decodeScan } from "./decodeScan";
import { encodeJpeg } from "./encodeJpeg";
import { scaleQuantTable } from "./forwardDct";
import { parseJpegHeaders } from "./parseJpegHeaders";
import { scanSegments } from "./scanSegments";
import { transcodeRestartInterval } from "./transcodeRestartInterval";

const solidImage = (
  width: number,
  height: number,
  [r, g, b]: [number, number, number],
): Uint8ClampedArray => {
  const pixels = new Uint8ClampedArray(width * height * 4);

  for (let offset = 0; offset < pixels.length; offset += 4) {
    pixels[offset] = r;
    pixels[offset + 1] = g;
    pixels[offset + 2] = b;
    pixels[offset + 3] = 255;
  }

  return pixels;
};

const gradientImage = (width: number, height: number): Uint8ClampedArray => {
  const pixels = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;

      pixels[offset] = Math.round((255 * x) / (width - 1));
      pixels[offset + 1] = Math.round((255 * y) / (height - 1));
      pixels[offset + 2] = 128;
      pixels[offset + 3] = 255;
    }
  }

  return pixels;
};

const readBack = (bytes: Uint8Array) => {
  const structure = scanSegments(bytes);
  const headers = parseJpegHeaders(bytes, structure);

  return { headers, decoded: decodeScan(bytes, structure, headers) };
};

describe("encodeJpeg", () => {
  describe("when an image is encoded", () => {
    it("produces a file darkroom's own parser accepts", () => {
      const bytes = encodeJpeg(gradientImage(64, 48), 64, 48);
      const { headers } = readBack(bytes);

      expect(headers.baseline).toBe(true);
      expect(headers.frame.width).toBe(64);
      expect(headers.frame.height).toBe(48);
      expect(headers.frame.components).toHaveLength(3);
    });

    it("declares 4:2:0 sampling", () => {
      const bytes = encodeJpeg(gradientImage(64, 48), 64, 48);
      const { headers } = readBack(bytes);
      const [luma, blue, red] = headers.frame.components;

      expect(luma.horizontalSampling).toBe(2);
      expect(luma.verticalSampling).toBe(2);
      expect(blue.horizontalSampling).toBe(1);
      expect(red.verticalSampling).toBe(1);
    });

    it("gives luma and chroma separate quantisation tables", () => {
      const bytes = encodeJpeg(gradientImage(32, 32), 32, 32);
      const { headers } = readBack(bytes);

      expect(headers.frame.components[0].quantizationTableId).toBe(0);
      expect(headers.frame.components[1].quantizationTableId).toBe(1);
    });
  });

  describe("when a flat grey block is encoded", () => {
    it("carries the brightness in the DC coefficient and nothing in the AC", () => {
      const level = 200;
      const bytes = encodeJpeg(
        solidImage(16, 16, [level, level, level]),
        16,
        16,
      );
      const { decoded } = readBack(bytes);

      const quant = scaleQuantTable(STANDARD_LUMINANCE_QUANT, 82)[0];
      const expected = Math.round((8 * (level - 128)) / quant);

      expect(decoded.coefficients[0][0]).toBe(expected);

      for (let index = 1; index < BLOCK_SIZE; index += 1) {
        expect(decoded.coefficients[0][index]).toBe(0);
      }
    });

    it("puts a neutral grey at the chroma midpoint", () => {
      const bytes = encodeJpeg(solidImage(16, 16, [128, 128, 128]), 16, 16);
      const { decoded } = readBack(bytes);

      expect(decoded.coefficients[1][0]).toBe(0);
      expect(decoded.coefficients[2][0]).toBe(0);
    });
  });

  describe("when the image is not a whole number of MCUs", () => {
    it("pads to full blocks without failing", () => {
      const bytes = encodeJpeg(gradientImage(17, 9), 17, 9);
      const { headers, decoded } = readBack(bytes);

      expect(headers.frame.width).toBe(17);
      expect(headers.frame.height).toBe(9);
      expect(decoded.frame.mcusPerLine).toBe(2);
      expect(decoded.frame.mcusPerColumn).toBe(1);
    });
  });

  describe("when a restart interval is requested", () => {
    it("writes it into the file and decodes back across the markers", () => {
      const bytes = encodeJpeg(gradientImage(96, 96), 96, 96, {
        restartIntervalMcu: 2,
      });
      const { headers, decoded } = readBack(bytes);

      expect(headers.restartInterval).toBe(2);
      expect(decoded.coefficients[0].length).toBeGreaterThan(0);
    });
  });

  describe("when the encoded file is transcoded by the lossless path", () => {
    it("keeps every coefficient", () => {
      const bytes = encodeJpeg(gradientImage(96, 64), 96, 64);
      const before = readBack(bytes).decoded;
      const after = readBack(transcodeRestartInterval(bytes, 4)).decoded;

      for (const [index, plane] of after.coefficients.entries()) {
        expect(Array.from(plane)).toEqual(
          Array.from(before.coefficients[index]),
        );
      }
    });
  });

  describe("when quality changes", () => {
    it("trades file size for detail", () => {
      const image = gradientImage(128, 128);
      const low = encodeJpeg(image, 128, 128, { quality: 20 });
      const high = encodeJpeg(image, 128, 128, { quality: 95 });

      expect(high.length).toBeGreaterThan(low.length);
    });
  });

  describe("when the dimensions are impossible", () => {
    it("refuses rather than emitting a broken file", () => {
      expect(() => encodeJpeg(new Uint8ClampedArray(0), 0, 10)).toThrow(
        /zero dimension/i,
      );
    });
  });
});

describe("scaleQuantTable", () => {
  describe("when quality is 50", () => {
    it("returns the reference table unchanged", () => {
      const table = scaleQuantTable(STANDARD_LUMINANCE_QUANT, 50);

      expect(Array.from(table)).toEqual([...STANDARD_LUMINANCE_QUANT]);
    });
  });

  describe("when quality is high", () => {
    it("produces smaller divisors, keeping more detail", () => {
      const high = scaleQuantTable(STANDARD_LUMINANCE_QUANT, 95);
      const low = scaleQuantTable(STANDARD_LUMINANCE_QUANT, 20);

      expect(high[0]).toBeLessThan(low[0]);
    });
  });

  describe("whatever the quality", () => {
    it("never produces a divisor outside the byte range", () => {
      for (const quality of [1, 10, 50, 90, 100, -5, 500]) {
        for (const table of [
          STANDARD_LUMINANCE_QUANT,
          STANDARD_CHROMINANCE_QUANT,
        ]) {
          for (const value of scaleQuantTable(table, quality)) {
            expect(value).toBeGreaterThanOrEqual(1);
            expect(value).toBeLessThanOrEqual(255);
          }
        }
      }
    });
  });
});

describe("zig-zag ordering", () => {
  describe("when the table is used to reorder a block", () => {
    it("is a permutation of all 64 positions", () => {
      expect(new Set(ZIGZAG_ORDER).size).toBe(BLOCK_SIZE);
      expect(Math.max(...ZIGZAG_ORDER)).toBe(BLOCK_SIZE - 1);
      expect(Math.min(...ZIGZAG_ORDER)).toBe(0);
    });

    it("starts at DC and ends at the highest frequency", () => {
      expect(ZIGZAG_ORDER[0]).toBe(0);
      expect(ZIGZAG_ORDER[BLOCK_SIZE - 1]).toBe(BLOCK_SIZE - 1);
    });
  });
});
