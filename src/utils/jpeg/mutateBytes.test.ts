import { isRestartMarker, MARKER_PREFIX } from "@/constants/jpeg";
import type { ScanRange } from "@/types/jpeg";
import type { ParamsOfKind } from "@/types/pipeline";
import { createRng } from "@/utils/random/createRng";
import { createFixtureJpeg } from "./createFixtureJpeg";
import { findScanRange } from "./findScanRange";
import { mutateBytes } from "./mutateBytes";
import { scanSegments } from "./scanSegments";

const baseParams: ParamsOfKind<"jpeg.byteMutation"> = {
  density: 1,
  rangeStart: 0,
  rangeEnd: 100,
  mode: "replace",
  amount: 0,
};

const findIllegalMarkers = (bytes: Uint8Array, scan: ScanRange): number[] => {
  const offenders: number[] = [];
  let offset = scan.start;

  while (offset < scan.end) {
    if (bytes[offset] !== MARKER_PREFIX) {
      offset += 1;
      continue;
    }

    const next = bytes[offset + 1];

    if (next === 0x00 || isRestartMarker(next)) {
      offset += 2;
      continue;
    }

    offenders.push(offset);
    offset += 1;
  }

  return offenders;
};

describe("mutateBytes", () => {
  describe("when every byte in the stream is offered for mutation", () => {
    it("never writes 0xFF and never disturbs an existing marker sequence", () => {
      const fixture = createFixtureJpeg({
        width: 128,
        height: 96,
        restartIntervalMcu: 2,
        seed: "marker-safety",
      });
      const original = Uint8Array.from(fixture.bytes);
      const scan = findScanRange(fixture.bytes);

      mutateBytes(fixture.bytes, baseParams, createRng("safety"));

      for (let offset = scan.start; offset < scan.end; offset += 1) {
        if (original[offset] === MARKER_PREFIX) {
          expect(fixture.bytes[offset]).toBe(MARKER_PREFIX);
          continue;
        }

        expect(fixture.bytes[offset]).not.toBe(MARKER_PREFIX);

        if (original[offset - 1] === MARKER_PREFIX) {
          expect(fixture.bytes[offset]).toBe(original[offset]);
        }
      }
    });

    it("leaves the file structurally parseable", () => {
      const fixture = createFixtureJpeg({
        width: 128,
        height: 96,
        restartIntervalMcu: 2,
        seed: "structure",
      });
      const before = scanSegments(fixture.bytes);

      mutateBytes(fixture.bytes, baseParams, createRng("structure"));

      const after = scanSegments(fixture.bytes);

      expect(after.scan).toEqual(before.scan);
      expect(after.segments.map((segment) => segment.marker)).toEqual(
        before.segments.map((segment) => segment.marker),
      );
      expect(findIllegalMarkers(fixture.bytes, after.scan)).toEqual([]);
    });

    it("reports the positions marker safety refused to touch", () => {
      const fixture = createFixtureJpeg({
        width: 128,
        height: 96,
        restartIntervalMcu: 2,
        seed: "skipped",
      });
      const result = mutateBytes(
        fixture.bytes,
        baseParams,
        createRng("skipped"),
      );

      expect(result.mutated).toBeGreaterThan(0);
      expect(result.skipped).toBeGreaterThan(0);
    });
  });

  describe("when a range is given", () => {
    it("leaves headers, trailing bytes and out-of-range data untouched", () => {
      const fixture = createFixtureJpeg({ width: 96, height: 96 });
      const original = Uint8Array.from(fixture.bytes);
      const scan = findScanRange(fixture.bytes);
      const scanLength = scan.end - scan.start;

      mutateBytes(
        fixture.bytes,
        { ...baseParams, rangeStart: 40, rangeEnd: 60 },
        createRng("range"),
      );

      const from = scan.start + Math.floor(scanLength * 0.4);
      const to = scan.start + Math.floor(scanLength * 0.6);

      for (let offset = 0; offset < fixture.bytes.length; offset += 1) {
        if (offset >= from && offset < to) {
          continue;
        }

        expect(fixture.bytes[offset]).toBe(original[offset]);
      }
    });

    it("treats an inverted range the same as an ordered one", () => {
      const forward = createFixtureJpeg({ width: 96, height: 96 });
      const inverted = createFixtureJpeg({ width: 96, height: 96 });

      mutateBytes(
        forward.bytes,
        { ...baseParams, rangeStart: 30, rangeEnd: 70 },
        createRng("order"),
      );
      mutateBytes(
        inverted.bytes,
        { ...baseParams, rangeStart: 70, rangeEnd: 30 },
        createRng("order"),
      );

      expect(Array.from(inverted.bytes)).toEqual(Array.from(forward.bytes));
    });
  });

  describe("when the same seed is replayed", () => {
    it("produces a bit-identical result", () => {
      const first = createFixtureJpeg({ width: 96, height: 96 });
      const second = createFixtureJpeg({ width: 96, height: 96 });

      mutateBytes(first.bytes, baseParams, createRng("replay"));
      mutateBytes(second.bytes, baseParams, createRng("replay"));

      expect(Array.from(second.bytes)).toEqual(Array.from(first.bytes));
    });

    it("produces a different result for a different seed", () => {
      const first = createFixtureJpeg({ width: 96, height: 96 });
      const second = createFixtureJpeg({ width: 96, height: 96 });

      mutateBytes(first.bytes, baseParams, createRng("seed-a"));
      mutateBytes(second.bytes, baseParams, createRng("seed-b"));

      expect(Array.from(second.bytes)).not.toEqual(Array.from(first.bytes));
    });
  });

  describe("when coherent events are requested", () => {
    it("changes an exact resolution-independent number of byte bursts", () => {
      const params: ParamsOfKind<"jpeg.byteMutation"> = {
        events: 4,
        burst: 3,
        rangeStart: 0,
        rangeEnd: 100,
        mode: "xor",
        amount: 64,
      };
      const small = new Uint8Array(120).fill(0x12);
      const large = new Uint8Array(1200).fill(0x12);

      const smallResult = mutateBytes(small, params, createRng("events"), {
        start: 0,
        end: small.length,
      });
      const largeResult = mutateBytes(large, params, createRng("events"), {
        start: 0,
        end: large.length,
      });

      expect(smallResult.mutated).toBe(12);
      expect(largeResult.mutated).toBe(12);
    });

    it("replays the same normalized event layout for the same seed", () => {
      const params: ParamsOfKind<"jpeg.byteMutation"> = {
        events: 5,
        burst: 1,
        rangeStart: 10,
        rangeEnd: 90,
        mode: "xor",
        amount: 16,
      };
      const first = new Uint8Array(200).fill(0x22);
      const second = Uint8Array.from(first);

      mutateBytes(first, params, createRng("layout"), {
        start: 0,
        end: first.length,
      });
      mutateBytes(second, params, createRng("layout"), {
        start: 0,
        end: second.length,
      });

      expect(second).toEqual(first);
    });
  });

  describe("when the density is zero", () => {
    it("changes nothing", () => {
      const fixture = createFixtureJpeg({ width: 64, height: 64 });
      const original = Uint8Array.from(fixture.bytes);

      const result = mutateBytes(
        fixture.bytes,
        { ...baseParams, density: 0 },
        createRng("quiet"),
      );

      expect(result.mutated).toBe(0);
      expect(Array.from(fixture.bytes)).toEqual(Array.from(original));
    });
  });

  describe("when the mode is xor", () => {
    it("flips exactly the requested bits where it is safe to do so", () => {
      const fixture = createFixtureJpeg({ width: 64, height: 64 });
      const original = Uint8Array.from(fixture.bytes);
      const scan = findScanRange(fixture.bytes);
      const mask = 0b0000_0001;

      mutateBytes(
        fixture.bytes,
        { ...baseParams, mode: "xor", amount: mask },
        createRng("xor"),
      );

      for (let offset = scan.start; offset < scan.end; offset += 1) {
        const changed = fixture.bytes[offset] !== original[offset];

        if (changed) {
          expect(fixture.bytes[offset]).toBe(original[offset] ^ mask);
        }
      }
    });
  });

  describe("when the mode is shift", () => {
    it("offsets the byte value and stays inside a byte", () => {
      const fixture = createFixtureJpeg({ width: 64, height: 64 });
      const original = Uint8Array.from(fixture.bytes);
      const scan = findScanRange(fixture.bytes);

      mutateBytes(
        fixture.bytes,
        { ...baseParams, mode: "shift", amount: 3 },
        createRng("shift"),
      );

      for (let offset = scan.start; offset < scan.end; offset += 1) {
        const value = fixture.bytes[offset];

        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(255);

        if (value !== original[offset]) {
          const shifted = (original[offset] + 3) & 0xff;

          expect(value).toBe(shifted === MARKER_PREFIX ? 0xfe : shifted);
        }
      }
    });
  });
});
