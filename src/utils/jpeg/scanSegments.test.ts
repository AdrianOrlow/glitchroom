import { JPEG_MARKER } from "@/constants/jpeg";
import { createFixtureJpeg } from "./createFixtureJpeg";
import { findScanRange } from "./findScanRange";
import { scanSegments } from "./scanSegments";

describe("scanSegments", () => {
  describe("when given a well-formed baseline JPEG", () => {
    it("lists the marker segments in file order", () => {
      const fixture = createFixtureJpeg({ width: 32, height: 32 });
      const markers = scanSegments(fixture.bytes).segments.map(
        (segment) => segment.marker,
      );

      expect(markers).toEqual([
        JPEG_MARKER.SOI,
        JPEG_MARKER.DQT,
        JPEG_MARKER.SOF0,
        JPEG_MARKER.DHT,
        JPEG_MARKER.DHT,
        JPEG_MARKER.SOS,
        JPEG_MARKER.EOI,
      ]);
    });

    it("puts the scan between the SOS header and the EOI marker", () => {
      const fixture = createFixtureJpeg({ width: 32, height: 32 });
      const { segments, scan } = scanSegments(fixture.bytes);

      const sos = segments.find(
        (segment) => segment.marker === JPEG_MARKER.SOS,
      );
      const eoi = segments.find(
        (segment) => segment.marker === JPEG_MARKER.EOI,
      );

      expect(scan.start).toBe(
        (sos?.payloadOffset ?? 0) + (sos?.payloadLength ?? 0),
      );
      expect(scan.end).toBe(eoi?.offset);
      expect(scan.end).toBeGreaterThan(scan.start);
    });

    it("includes a DRI segment when the file declares restarts", () => {
      const fixture = createFixtureJpeg({
        width: 64,
        height: 64,
        restartIntervalMcu: 2,
      });

      expect(
        scanSegments(fixture.bytes).segments.map((segment) => segment.marker),
      ).toContain(JPEG_MARKER.DRI);
    });
  });

  describe("when the entropy stream contains marker-like bytes", () => {
    it("treats stuffed pairs and restart markers as scan data", () => {
      const fixture = createFixtureJpeg({
        width: 64,
        height: 64,
        restartIntervalMcu: 1,
        seed: "stuffing",
      });
      const { scan } = scanSegments(fixture.bytes);

      expect(fixture.bytes[scan.end]).toBe(0xff);
      expect(fixture.bytes[scan.end + 1]).toBe(JPEG_MARKER.EOI);
    });
  });

  describe("when the input is not a JPEG", () => {
    it("rejects a buffer without an SOI marker", () => {
      expect(() => scanSegments(Uint8Array.of(0x00, 0x01, 0x02, 0x03))).toThrow(
        /SOI/i,
      );
    });

    it("rejects a buffer too short to hold a marker", () => {
      expect(() => scanSegments(Uint8Array.of(0xff))).toThrow(/SOI/i);
    });
  });

  describe("when the file has no scan at all", () => {
    it("rejects a headers-only file", () => {
      const headerOnly = Uint8Array.of(
        0xff,
        JPEG_MARKER.SOI,
        0xff,
        JPEG_MARKER.DQT,
        0x00,
        0x03,
        0x00,
        0xff,
        JPEG_MARKER.EOI,
      );

      expect(() => scanSegments(headerOnly)).toThrow(/no SOS/i);
    });
  });

  describe("when a segment declares an impossible length", () => {
    it("rejects the file instead of walking off the buffer", () => {
      const broken = Uint8Array.of(
        0xff,
        JPEG_MARKER.SOI,
        0xff,
        JPEG_MARKER.DQT,
        0x00,
        0x01,
        0x00,
      );

      expect(() => scanSegments(broken)).toThrow(/length/i);
    });
  });
});

describe("findScanRange", () => {
  describe("when given a baseline JPEG", () => {
    it("returns the same range the full parse reports", () => {
      const fixture = createFixtureJpeg({ width: 48, height: 48 });

      expect(findScanRange(fixture.bytes)).toEqual(
        scanSegments(fixture.bytes).scan,
      );
    });
  });
});
