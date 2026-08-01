import { isRestartMarker, MARKER_PREFIX } from "@/constants/jpeg";
import type { Pipeline } from "@/types/pipeline";
import { encodeJpeg } from "@/utils/jpeg/encodeJpeg";
import { parseJpegHeaders } from "@/utils/jpeg/parseJpegHeaders";
import { resolveRestartIntervalMcu } from "@/utils/jpeg/resolveRestartInterval";
import { scanSegments } from "@/utils/jpeg/scanSegments";
import { applyJpegPipeline } from "./applyJpegPipeline";

const BANDS_PER_ROW = 12;

const buildScene = (width: number, height: number): Uint8ClampedArray => {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const horizon = Math.round(height * 0.6);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const across = x / width;
      const down = y / height;

      const sky = y < horizon;
      pixels[offset] = sky ? 40 + 200 * down : 60 - 30 * down;
      pixels[offset + 1] = sky ? 70 + 90 * down : 52 - 24 * down;
      pixels[offset + 2] = sky ? 120 - 40 * down : 58 - 20 * down;
      pixels[offset + 3] = 255;

      if (across > 0.4 && across < 0.46 && y > horizon - height * 0.3) {
        pixels[offset] = 26;
        pixels[offset + 1] = 26;
        pixels[offset + 2] = 32;
      }
    }
  }

  return pixels;
};

const buildPipeline = (): Pipeline => ({
  version: 2,
  seed: "resolution-independence",
  source: "jpeg",
  demosaic: 3,
  steps: [
    {
      id: "jpeg.restart-1",
      kind: "jpeg.restart",
      enabled: true,
      params: { bandsPerRow: BANDS_PER_ROW },
    },
    {
      id: "jpeg.byteMutation-1",
      kind: "jpeg.byteMutation",
      enabled: true,
      params: {
        density: 0.0015,
        rangeStart: 10,
        rangeEnd: 90,
        mode: "xor",
        amount: 64,
      },
    },
  ],
});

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

const develop = (width: number, height: number) => {
  const source = encodeJpeg(buildScene(width, height), width, height, {
    quality: 85,
  });
  const { bytes, failedStepId } = applyJpegPipeline(source, buildPipeline());

  expect(failedStepId).toBeUndefined();

  const structure = scanSegments(bytes);
  const headers = parseJpegHeaders(bytes, structure);

  return {
    height,
    frame: headers.frame,
    restarts: countRestartMarkers(bytes),
  };
};

describe("resolution independence of the restart density", () => {
  describe("when the same recipe develops the same scene at two sizes", () => {
    it("puts the same number of bands across the frame height", () => {
      const small = develop(640, 480);
      const large = develop(1600, 1200);

      const smallDensity = small.restarts / small.height;
      const largeDensity = large.restarts / large.height;

      expect(largeDensity).toBeGreaterThan(0);
      expect(Math.abs(largeDensity - smallDensity) / smallDensity).toBeLessThan(
        0.1,
      );
    });

    it("keeps the band density within what whole MCUs can express", () => {
      for (const [width, height] of [
        [640, 480],
        [1600, 1200],
      ]) {
        const { frame } = develop(width, height);
        const achieved =
          frame.mcusPerLine /
          resolveRestartIntervalMcu(
            frame.mcusPerLine,
            frame.totalMcus,
            BANDS_PER_ROW,
          );

        const quantisationBound =
          BANDS_PER_ROW ** 2 / (2 * frame.mcusPerLine) + 0.01;

        expect(Math.abs(achieved - BANDS_PER_ROW)).toBeLessThanOrEqual(
          quantisationBound,
        );
      }
    });
  });

  describe("when the interval is stored absolutely instead", () => {
    it("is the behaviour this test exists to rule out", () => {
      const small = develop(640, 480);
      const large = develop(1600, 1200);

      const fixedInterval = 8;
      const smallFixed = small.frame.totalMcus / fixedInterval / small.height;
      const largeFixed = large.frame.totalMcus / fixedInterval / large.height;

      expect(Math.abs(largeFixed - smallFixed) / smallFixed).toBeGreaterThan(
        0.5,
      );
    });
  });
});
