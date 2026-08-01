import { isRestartMarker, MARKER_PREFIX } from "@/constants/jpeg";
import { createFixtureJpeg } from "./createFixtureJpeg";
import { findScanRange } from "./findScanRange";
import { resolveRestartIntervalForFrame } from "./resolveRestartInterval";
import { scanSegments } from "./scanSegments";
import {
  duplicateBlock,
  interleaveRanges,
  reverseRange,
} from "./structuralOps";

const expectStreamStaysDecodable = (bytes: Uint8Array): void => {
  const { scan } = scanSegments(bytes);
  let offset = scan.start;

  while (offset < scan.end) {
    if (bytes[offset] !== MARKER_PREFIX) {
      offset += 1;
      continue;
    }

    const next = bytes[offset + 1];

    expect(next === 0x00 || isRestartMarker(next)).toBe(true);
    offset += 2;
  }
};

const buildFixture = (seed: string) =>
  createFixtureJpeg({
    width: 128,
    height: 96,
    restartIntervalMcu: 2,
    seed,
  });

const REFERENCE_WIDTH = 320;

const collectRestartPayloads = (
  bytes: Uint8Array,
): { start: number; end: number }[] => {
  const scan = findScanRange(bytes);
  const payloads: { start: number; end: number }[] = [];
  let start = scan.start;
  let offset = scan.start;

  while (offset + 1 < scan.end) {
    if (bytes[offset] === MARKER_PREFIX && isRestartMarker(bytes[offset + 1])) {
      payloads.push({ start, end: offset });
      start = offset + 2;
      offset += 2;
      continue;
    }

    offset += bytes[offset] === MARKER_PREFIX ? 2 : 1;
  }

  payloads.push({ start, end: scan.end });
  return payloads;
};

const changedReferenceCells = (
  before: Uint8Array,
  after: Uint8Array,
  frame: ReturnType<typeof createFixtureJpeg>["frame"],
  restartInterval: number,
  bandsPerRow: number,
): number[] => {
  const beforePayloads = collectRestartPayloads(before);
  const afterPayloads = collectRestartPayloads(after);
  const referenceHeight = Math.round(
    (REFERENCE_WIDTH * frame.height) / frame.width,
  );
  const rows = Math.ceil(referenceHeight / (8 * frame.maxVerticalSampling));
  const changed = new Set<number>();

  for (let index = 0; index < beforePayloads.length; index += 1) {
    const firstMcu = index * restartInterval;

    if (firstMcu >= frame.totalMcus) {
      break;
    }

    const beforePayload = beforePayloads[index];
    const afterPayload = afterPayloads[index];
    const beforeBytes = before.subarray(beforePayload.start, beforePayload.end);
    const afterBytes = after.subarray(afterPayload.start, afterPayload.end);

    if (
      beforeBytes.length === afterBytes.length &&
      beforeBytes.every((value, byte) => value === afterBytes[byte])
    ) {
      continue;
    }

    const mcuX = firstMcu % frame.mcusPerLine;
    const mcuY = Math.floor(firstMcu / frame.mcusPerLine);
    const column = Math.min(
      bandsPerRow - 1,
      Math.floor((mcuX * bandsPerRow) / frame.mcusPerLine),
    );
    const row = Math.min(
      rows - 1,
      Math.floor((mcuY * rows) / frame.mcusPerColumn),
    );

    changed.add(row * bandsPerRow + column);
  }

  return [...changed].sort((left, right) => left - right);
};

describe("structural operations", () => {
  describe("reverseRange", () => {
    describe("when a slice is reversed", () => {
      it("mirrors the bytes inside the range", () => {
        const fixture = buildFixture("reverse");
        const original = Uint8Array.from(fixture.bytes);
        const scan = findScanRange(fixture.bytes);
        const scanLength = scan.end - scan.start;
        const from = scan.start + Math.floor(scanLength * 0.3);
        const to = scan.start + Math.floor(scanLength * 0.5);

        reverseRange(fixture.bytes, { rangeStart: 30, rangeEnd: 50 });

        const originalSlice = Array.from(original.subarray(from, to)).reverse();
        const mirrored = Array.from(fixture.bytes.subarray(from, to));

        for (const [index, value] of mirrored.entries()) {
          if (value !== 0xfe) {
            expect(value).toBe(originalSlice[index]);
          }
        }
      });

      it("keeps the length and the marker structure intact", () => {
        const fixture = buildFixture("reverse-structure");
        const before = scanSegments(fixture.bytes);
        const originalLength = fixture.bytes.length;

        reverseRange(fixture.bytes, { rangeStart: 20, rangeEnd: 60 });

        expect(fixture.bytes.length).toBe(originalLength);
        expect(scanSegments(fixture.bytes).scan).toEqual(before.scan);
        expectStreamStaysDecodable(fixture.bytes);
      });

      it("leaves bytes outside the range untouched", () => {
        const fixture = buildFixture("reverse-bounds");
        const original = Uint8Array.from(fixture.bytes);
        const scan = findScanRange(fixture.bytes);
        const scanLength = scan.end - scan.start;

        reverseRange(fixture.bytes, { rangeStart: 40, rangeEnd: 60 });

        const from = scan.start + Math.floor(scanLength * 0.4);
        const to = scan.start + Math.floor(scanLength * 0.6);

        for (let offset = 0; offset < from; offset += 1) {
          expect(fixture.bytes[offset]).toBe(original[offset]);
        }

        for (let offset = to; offset < fixture.bytes.length; offset += 1) {
          expect(fixture.bytes[offset]).toBe(original[offset]);
        }
      });

      describe("when the range is empty", () => {
        it("changes nothing", () => {
          const fixture = buildFixture("reverse-empty");
          const original = Uint8Array.from(fixture.bytes);

          reverseRange(fixture.bytes, { rangeStart: 50, rangeEnd: 50 });

          expect(Array.from(fixture.bytes)).toEqual(Array.from(original));
        });
      });
    });
  });

  describe("duplicateBlock", () => {
    describe("when a block is copied over another", () => {
      it("keeps the length and the marker structure intact", () => {
        const fixture = buildFixture("duplicate");
        const before = scanSegments(fixture.bytes);
        const originalLength = fixture.bytes.length;

        duplicateBlock(fixture.bytes, {
          sourceStart: 10,
          length: 15,
          targetStart: 60,
        });

        expect(fixture.bytes.length).toBe(originalLength);
        expect(scanSegments(fixture.bytes).scan).toEqual(before.scan);
        expectStreamStaysDecodable(fixture.bytes);
      });

      it("clamps a copy that would run past the end of the scan", () => {
        const fixture = buildFixture("duplicate-clamp");
        const before = scanSegments(fixture.bytes);

        duplicateBlock(fixture.bytes, {
          sourceStart: 50,
          length: 100,
          targetStart: 90,
        });

        expect(scanSegments(fixture.bytes).scan).toEqual(before.scan);
        expectStreamStaysDecodable(fixture.bytes);
      });

      describe("when the length is zero", () => {
        it("changes nothing", () => {
          const fixture = buildFixture("duplicate-empty");
          const original = Uint8Array.from(fixture.bytes);

          duplicateBlock(fixture.bytes, {
            sourceStart: 10,
            length: 0,
            targetStart: 60,
          });

          expect(Array.from(fixture.bytes)).toEqual(Array.from(original));
        });
      });
    });
  });

  describe("interleaveRanges", () => {
    describe("when two ranges are woven together", () => {
      it("keeps the length and the marker structure intact", () => {
        const fixture = buildFixture("interleave");
        const before = scanSegments(fixture.bytes);
        const restartOffsetsBefore = collectRestartPayloads(fixture.bytes)
          .slice(0, -1)
          .map((payload) => payload.end);
        const originalLength = fixture.bytes.length;

        interleaveRanges(fixture.bytes, {
          firstStart: 10,
          secondStart: 55,
          length: 30,
          chunkBytes: 32,
        });

        expect(fixture.bytes.length).toBe(originalLength);
        expect(scanSegments(fixture.bytes).scan).toEqual(before.scan);
        expect(
          collectRestartPayloads(fixture.bytes)
            .slice(0, -1)
            .map((payload) => payload.end),
        ).toEqual(restartOffsetsBefore);
        expectStreamStaysDecodable(fixture.bytes);
      });

      it("swaps bytes between the two ranges rather than discarding them", () => {
        const fixture = buildFixture("interleave-swap");
        const original = Uint8Array.from(fixture.bytes);

        interleaveRanges(fixture.bytes, {
          firstStart: 10,
          secondStart: 55,
          length: 30,
          chunkBytes: 32,
        });

        const countBefore = new Map<number, number>();
        const countAfter = new Map<number, number>();

        for (const value of original) {
          countBefore.set(value, (countBefore.get(value) ?? 0) + 1);
        }

        for (const value of fixture.bytes) {
          countAfter.set(value, (countAfter.get(value) ?? 0) + 1);
        }

        for (const [value, count] of countBefore) {
          if (value !== 0xff && value !== 0xfe) {
            expect(countAfter.get(value)).toBe(count);
          }
        }
      });

      it("touches the same reference-sized regions at different resolutions", () => {
        const bandsPerRow = 8;
        const params = {
          firstStart: 18,
          secondStart: 62,
          length: 12,
          chunks: 8,
        };
        const run = (width: number, height: number) => {
          const draft = createFixtureJpeg({ width, height, seed: "weave" });
          const restartInterval = resolveRestartIntervalForFrame(
            draft.frame,
            bandsPerRow,
          );
          const fixture = createFixtureJpeg({
            width,
            height,
            restartIntervalMcu: restartInterval,
            seed: "weave",
          });
          const before = Uint8Array.from(fixture.bytes);

          interleaveRanges(fixture.bytes, params, undefined, bandsPerRow);

          return changedReferenceCells(
            before,
            fixture.bytes,
            fixture.frame,
            restartInterval,
            bandsPerRow,
          );
        };

        expect(run(960, 480)).toEqual(run(320, 160));
      });

      describe("when the two ranges are the same", () => {
        it("changes nothing", () => {
          const fixture = buildFixture("interleave-identical");
          const original = Uint8Array.from(fixture.bytes);

          interleaveRanges(fixture.bytes, {
            firstStart: 40,
            secondStart: 40,
            length: 20,
            chunkBytes: 16,
          });

          expect(Array.from(fixture.bytes)).toEqual(Array.from(original));
        });
      });
    });
  });
});
