import { createFixtureJpeg } from "./createFixtureJpeg";
import { decodeScan } from "./decodeScan";
import { encodeScan } from "./encodeScan";
import { parseJpegHeaders } from "./parseJpegHeaders";
import { scanSegments } from "./scanSegments";

const decodeFixture = (bytes: Uint8Array) => {
  const structure = scanSegments(bytes);
  const headers = parseJpegHeaders(bytes, structure);

  return { headers, decoded: decodeScan(bytes, structure, headers) };
};

describe("decodeScan", () => {
  describe("when a fixture with known coefficients is decoded", () => {
    it("recovers every coefficient of a 4:2:0 frame", () => {
      const fixture = createFixtureJpeg({
        width: 64,
        height: 48,
        seed: "decode-420",
      });
      const { decoded } = decodeFixture(fixture.bytes);

      expect(decoded.coefficients).toHaveLength(3);

      for (const [index, plane] of decoded.coefficients.entries()) {
        expect(Array.from(plane)).toEqual(
          Array.from(fixture.coefficients[index]),
        );
      }
    });

    it("recovers every coefficient of a single-component frame", () => {
      const fixture = createFixtureJpeg({
        width: 24,
        height: 24,
        components: [{ horizontalSampling: 1, verticalSampling: 1 }],
        seed: "decode-grayscale",
      });
      const { decoded } = decodeFixture(fixture.bytes);

      expect(decoded.coefficients).toHaveLength(1);
      expect(Array.from(decoded.coefficients[0])).toEqual(
        Array.from(fixture.coefficients[0]),
      );
    });

    it("recovers every coefficient across restart markers", () => {
      const fixture = createFixtureJpeg({
        width: 96,
        height: 96,
        restartIntervalMcu: 3,
        seed: "decode-restarts",
      });
      const { headers, decoded } = decodeFixture(fixture.bytes);

      expect(headers.restartInterval).toBe(3);

      for (const [index, plane] of decoded.coefficients.entries()) {
        expect(Array.from(plane)).toEqual(
          Array.from(fixture.coefficients[index]),
        );
      }
    });
  });

  describe("when a frame is not a whole number of MCUs wide", () => {
    it("still decodes the padding blocks that fill the last MCU", () => {
      const fixture = createFixtureJpeg({
        width: 17,
        height: 9,
        seed: "decode-padded",
      });
      const { decoded } = decodeFixture(fixture.bytes);

      expect(decoded.frame.mcusPerLine).toBe(2);
      expect(decoded.frame.mcusPerColumn).toBe(1);

      for (const [index, plane] of decoded.coefficients.entries()) {
        expect(Array.from(plane)).toEqual(
          Array.from(fixture.coefficients[index]),
        );
      }
    });
  });

  describe("when the decoded scan is written straight back out", () => {
    it("reproduces the original entropy-coded bytes exactly", () => {
      const fixture = createFixtureJpeg({
        width: 64,
        height: 64,
        seed: "roundtrip",
      });
      const structure = scanSegments(fixture.bytes);
      const { headers, decoded } = decodeFixture(fixture.bytes);

      const reencoded = encodeScan(decoded, headers, headers.restartInterval);
      const original = fixture.bytes.subarray(
        structure.scan.start,
        structure.scan.end,
      );

      expect(Array.from(reencoded)).toEqual(Array.from(original));
    });
  });
});
