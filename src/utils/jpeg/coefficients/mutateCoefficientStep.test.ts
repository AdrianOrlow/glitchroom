import { BLOCK_SIZE } from "@/constants/jpeg";
import type { PipelineStep } from "@/types/pipeline";
import { createFixtureJpeg } from "../createFixtureJpeg";
import { decodeScan } from "../decodeScan";
import { parseJpegHeaders } from "../parseJpegHeaders";
import { scanSegments } from "../scanSegments";
import { mutateCoefficientStep } from "./mutateCoefficientStep";

const decode = (bytes: Uint8Array) => {
  const structure = scanSegments(bytes);
  const headers = parseJpegHeaders(bytes, structure);
  return {
    headers,
    decoded: decodeScan(bytes, structure, headers),
  };
};

const changedDcRange = (
  before: Int16Array,
  after: Int16Array,
): readonly [number, number] => {
  const changed: number[] = [];

  for (let offset = 0; offset < before.length; offset += BLOCK_SIZE) {
    if (before[offset] !== after[offset]) {
      changed.push(offset / BLOCK_SIZE);
    }
  }

  return [changed[0], changed.at(-1) as number];
};

describe("mutateCoefficientStep", () => {
  describe("when a structural region is duplicated", () => {
    it("copies a run of distinct native JPEG blocks instead of enlarging one raster tile", () => {
      const fixture = createFixtureJpeg({
        width: 320,
        height: 64,
        components: [{ horizontalSampling: 1, verticalSampling: 1 }],
        seed: "native-detail",
      });
      const { decoded, headers } = decode(fixture.bytes);
      const original = decoded.coefficients[0].slice();
      const step: PipelineStep = {
        id: "duplicate",
        kind: "block.rearrange",
        enabled: true,
        params: {
          segment: 0,
          source: 0,
          target: 0.5,
          length: 0.25,
          mode: "duplicate",
          restartFraction: 1,
        },
      };

      mutateCoefficientStep(decoded, headers, step, []);

      const copiedBlocks = new Set<string>();

      for (let index = 0; index < 10; index += 1) {
        const sourceStart = index * BLOCK_SIZE;
        const targetStart = (20 + index) * BLOCK_SIZE;
        const sourceBlock = original.slice(
          sourceStart,
          sourceStart + BLOCK_SIZE,
        );
        const targetBlock = decoded.coefficients[0].slice(
          targetStart,
          targetStart + BLOCK_SIZE,
        );

        expect(Array.from(targetBlock)).toEqual(Array.from(sourceBlock));
        copiedBlocks.add(Array.from(targetBlock).join(","));
      }

      expect(copiedBlocks.size).toBeGreaterThan(1);
    });
  });

  describe("when the same DC gesture is applied at different resolutions", () => {
    it("keeps its normalized position and width on the 320 px reference grid", () => {
      const normalizedRanges = [320, 1600].map((width) => {
        const fixture = createFixtureJpeg({
          width,
          height: width / 2,
          components: [{ horizontalSampling: 1, verticalSampling: 1 }],
          seed: `dc-${width}`,
        });
        const { decoded, headers } = decode(fixture.bytes);
        const original = decoded.coefficients[0].slice();
        const step: PipelineStep = {
          id: "drift",
          kind: "block.dcDrift",
          enabled: true,
          params: { position: 0.3, amount: 64, restartFraction: 2 },
        };

        mutateCoefficientStep(decoded, headers, step, []);

        const count = decoded.coefficients[0].length / BLOCK_SIZE;
        const [start, end] = changedDcRange(original, decoded.coefficients[0]);
        return [start / count, (end + 1) / count] as const;
      });

      expect(normalizedRanges[1][0]).toBeCloseTo(normalizedRanges[0][0], 2);
      expect(normalizedRanges[1][1]).toBeCloseTo(normalizedRanges[0][1], 2);
    });
  });
});
