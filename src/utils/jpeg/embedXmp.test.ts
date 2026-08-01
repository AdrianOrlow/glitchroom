import { JPEG_MARKER } from "@/constants/jpeg";
import { createFixtureJpeg } from "./createFixtureJpeg";
import { embedXmp } from "./embedXmp";
import { scanSegments } from "./scanSegments";

const readScan = (bytes: Uint8Array) => {
  const { scan } = scanSegments(bytes);

  return Array.from(bytes.subarray(scan.start, scan.end));
};

describe("embedXmp", () => {
  describe("when a packet is embedded", () => {
    it("adds exactly one APP1 segment", () => {
      const fixture = createFixtureJpeg({ width: 32, height: 32 });
      const withXmp = embedXmp(fixture.bytes, "<x:xmpmeta/>");

      const app1Count = scanSegments(withXmp).segments.filter(
        (segment) => segment.marker === JPEG_MARKER.APP0 + 1,
      ).length;

      expect(app1Count).toBe(1);
    });

    it("leaves the entropy-coded data byte for byte identical", () => {
      const fixture = createFixtureJpeg({ width: 64, height: 64 });
      const withXmp = embedXmp(fixture.bytes, "<x:xmpmeta/>");

      expect(readScan(withXmp)).toEqual(readScan(fixture.bytes));
    });

    it("keeps the file parseable and the marker order sane", () => {
      const fixture = createFixtureJpeg({ width: 32, height: 32 });
      const withXmp = embedXmp(fixture.bytes, "<x:xmpmeta/>");
      const markers = scanSegments(withXmp).segments.map(
        (segment) => segment.marker,
      );

      expect(markers[0]).toBe(JPEG_MARKER.SOI);
      expect(markers[1]).toBe(JPEG_MARKER.APP0 + 1);
      expect(markers.at(-1)).toBe(JPEG_MARKER.EOI);
    });

    it("carries the packet text verbatim", () => {
      const fixture = createFixtureJpeg({ width: 32, height: 32 });
      const packet = '<x:xmpmeta darkroom:seed="hydrargyrum"/>';
      const withXmp = embedXmp(fixture.bytes, packet);

      const segment = scanSegments(withXmp).segments.find(
        (candidate) => candidate.marker === JPEG_MARKER.APP0 + 1,
      );
      const text = new TextDecoder().decode(
        withXmp.subarray(
          segment?.payloadOffset,
          (segment?.payloadOffset ?? 0) + (segment?.payloadLength ?? 0),
        ),
      );

      expect(text).toContain("http://ns.adobe.com/xap/1.0/");
      expect(text).toContain(packet);
    });
  });

  describe("when the packet is larger than a segment can hold", () => {
    it("refuses rather than writing a truncated segment", () => {
      const fixture = createFixtureJpeg({ width: 32, height: 32 });

      expect(() => embedXmp(fixture.bytes, "x".repeat(70_000))).toThrow(
        /over the .* limit/i,
      );
    });
  });
});
