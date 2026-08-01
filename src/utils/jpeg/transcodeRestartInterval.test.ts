import { isRestartMarker, JPEG_MARKER, MARKER_PREFIX } from "@/constants/jpeg";
import { createFixtureJpeg } from "./createFixtureJpeg";
import { decodeScan } from "./decodeScan";
import { encodeJpeg } from "./encodeJpeg";
import { parseJpegHeaders } from "./parseJpegHeaders";
import { resolveRestartIntervalForFrame } from "./resolveRestartInterval";
import { scanSegments } from "./scanSegments";
import { transcodeRestartInterval } from "./transcodeRestartInterval";

const readCoefficients = (bytes: Uint8Array) => {
  const structure = scanSegments(bytes);
  const headers = parseJpegHeaders(bytes, structure);

  return {
    headers,
    structure,
    decoded: decodeScan(bytes, structure, headers),
  };
};

const countRestartMarkers = (bytes: Uint8Array): number => {
  const { scan } = scanSegments(bytes);
  let count = 0;

  for (let offset = scan.start; offset + 1 < scan.end; offset += 1) {
    if (bytes[offset] === MARKER_PREFIX && isRestartMarker(bytes[offset + 1])) {
      count += 1;
    }
  }

  return count;
};

describe("transcodeRestartInterval", () => {
  describe("when a file without restart markers is given an interval", () => {
    it("preserves every coefficient", () => {
      const fixture = createFixtureJpeg({
        width: 128,
        height: 96,
        seed: "add-restarts",
      });
      const transcoded = transcodeRestartInterval(fixture.bytes, 4);
      const { decoded } = readCoefficients(transcoded);

      for (const [index, plane] of decoded.coefficients.entries()) {
        expect(Array.from(plane)).toEqual(
          Array.from(fixture.coefficients[index]),
        );
      }
    });

    it("inserts a DRI segment carrying the requested interval", () => {
      const fixture = createFixtureJpeg({
        width: 128,
        height: 96,
        seed: "add-dri",
      });

      expect(
        scanSegments(fixture.bytes).segments.some(
          (segment) => segment.marker === JPEG_MARKER.DRI,
        ),
      ).toBe(false);

      const before = readCoefficients(fixture.bytes);
      const transcoded = transcodeRestartInterval(fixture.bytes, 4);
      const { headers } = readCoefficients(transcoded);

      expect(headers.restartInterval).toBe(
        resolveRestartIntervalForFrame(before.decoded.frame, 4),
      );
    });

    it("writes one restart marker per completed interval", () => {
      const fixture = createFixtureJpeg({
        width: 128,
        height: 96,
        seed: "count-restarts",
      });
      const { decoded } = readCoefficients(fixture.bytes);
      const bandsPerRow = 4;
      const interval = resolveRestartIntervalForFrame(
        decoded.frame,
        bandsPerRow,
      );

      const transcoded = transcodeRestartInterval(fixture.bytes, bandsPerRow);

      expect(countRestartMarkers(transcoded)).toBe(
        Math.ceil(decoded.frame.totalMcus / interval) - 1,
      );
    });
  });

  describe("when the interval changes on a file that already has restarts", () => {
    it("preserves every coefficient", () => {
      const fixture = createFixtureJpeg({
        width: 128,
        height: 96,
        restartIntervalMcu: 6,
        seed: "change-interval",
      });
      const before = readCoefficients(fixture.bytes);
      const transcoded = transcodeRestartInterval(fixture.bytes, 2);
      const { headers, decoded } = readCoefficients(transcoded);

      expect(headers.restartInterval).toBe(
        resolveRestartIntervalForFrame(before.decoded.frame, 2),
      );

      for (const [index, plane] of decoded.coefficients.entries()) {
        expect(Array.from(plane)).toEqual(
          Array.from(fixture.coefficients[index]),
        );
      }
    });
  });

  describe("when the interval is set to zero", () => {
    it("strips the restart markers but keeps the coefficients", () => {
      const fixture = createFixtureJpeg({
        width: 128,
        height: 96,
        restartIntervalMcu: 5,
        seed: "strip-restarts",
      });

      expect(countRestartMarkers(fixture.bytes)).toBeGreaterThan(0);

      const transcoded = transcodeRestartInterval(fixture.bytes, 0);
      const { headers, decoded } = readCoefficients(transcoded);

      expect(countRestartMarkers(transcoded)).toBe(0);
      expect(headers.restartInterval).toBe(0);

      for (const [index, plane] of decoded.coefficients.entries()) {
        expect(Array.from(plane)).toEqual(
          Array.from(fixture.coefficients[index]),
        );
      }
    });
  });

  describe("when the same transcode is run twice", () => {
    it("is idempotent", () => {
      const fixture = createFixtureJpeg({
        width: 96,
        height: 64,
        restartIntervalMcu: 3,
        seed: "identity",
      });

      const once = transcodeRestartInterval(fixture.bytes, 3);
      const twice = transcodeRestartInterval(once, 3);

      expect(Array.from(twice)).toEqual(Array.from(once));
    });

    it("keeps the coefficients across a repeated round trip", () => {
      const fixture = createFixtureJpeg({
        width: 96,
        height: 64,
        seed: "repeat",
      });

      const once = transcodeRestartInterval(fixture.bytes, 5);
      const twice = transcodeRestartInterval(once, 5);

      for (const [index, plane] of readCoefficients(
        twice,
      ).decoded.coefficients.entries()) {
        expect(Array.from(plane)).toEqual(
          Array.from(fixture.coefficients[index]),
        );
      }
    });
  });

  describe("when the source carries entropy-optimised tables", () => {
    const buildOptimisedSource = () => {
      const scene = new Uint8ClampedArray(256 * 192 * 4);

      for (let y = 0; y < 192; y += 1) {
        for (let x = 0; x < 256; x += 1) {
          const offset = (y * 256 + x) * 4;
          const level = 210 + Math.round(6 * Math.sin(x / 40));

          scene[offset] = level;
          scene[offset + 1] = level;
          scene[offset + 2] = level - 12;
          scene[offset + 3] = 255;
        }
      }

      return transcodeRestartInterval(encodeJpeg(scene, 256, 192), 0, {
        tableMode: "optimized",
      });
    };

    it("the source really is missing the category re-framing needs", () => {
      const source = buildOptimisedSource();
      const { headers } = readCoefficients(source);
      const dcSymbols = new Set(headers.dcTableSpecs[0]?.symbols ?? []);

      expect(dcSymbols.has(8)).toBe(false);
    });

    it("re-frames it anyway, without losing a coefficient", () => {
      const source = buildOptimisedSource();
      const before = readCoefficients(source).decoded;

      const transcoded = transcodeRestartInterval(source, 6);
      const after = readCoefficients(transcoded).decoded;

      for (const [index, plane] of after.coefficients.entries()) {
        expect(Array.from(plane)).toEqual(
          Array.from(before.coefficients[index]),
        );
      }
    });

    it("writes the expected number of restart markers", () => {
      const source = buildOptimisedSource();
      const { decoded } = readCoefficients(source);

      const interval = resolveRestartIntervalForFrame(decoded.frame, 6);
      const transcoded = transcodeRestartInterval(source, 6);

      expect(countRestartMarkers(transcoded)).toBe(
        Math.ceil(decoded.frame.totalMcus / interval) - 1,
      );
    });

    it("decodes to the same coefficients under the optimised table mode too", () => {
      const source = buildOptimisedSource();
      const before = readCoefficients(source).decoded;

      const transcoded = transcodeRestartInterval(source, 6, {
        tableMode: "optimized",
      });
      const after = readCoefficients(transcoded).decoded;

      for (const [index, plane] of after.coefficients.entries()) {
        expect(Array.from(plane)).toEqual(
          Array.from(before.coefficients[index]),
        );
      }
    });

    it("produces a smaller file under the optimised table mode", () => {
      const source = buildOptimisedSource();

      const standard = transcodeRestartInterval(source, 6);
      const optimized = transcodeRestartInterval(source, 6, {
        tableMode: "optimized",
      });

      expect(optimized.length).toBeLessThan(standard.length);
    });
  });

  describe("when the file is progressive", () => {
    it("refuses with an explicit message instead of mangling it", () => {
      const fixture = createFixtureJpeg({
        width: 32,
        height: 32,
        seed: "progressive",
      });
      const progressive = Uint8Array.from(fixture.bytes);
      const sofOffset = scanSegments(progressive).segments.find(
        (segment) => segment.marker === JPEG_MARKER.SOF0,
      )?.offset;

      expect(sofOffset).toBeDefined();
      progressive[(sofOffset as number) + 1] = JPEG_MARKER.SOF2;

      expect(() => transcodeRestartInterval(progressive, 4)).toThrow(
        /baseline sequential/i,
      );
    });
  });

  describe("when the input is not a JPEG at all", () => {
    it("refuses before touching any bytes", () => {
      expect(() =>
        transcodeRestartInterval(Uint8Array.of(1, 2, 3, 4, 5), 4),
      ).toThrow(/SOI/i);
    });
  });
});
