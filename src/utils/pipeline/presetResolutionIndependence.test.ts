import { BLOCK_SIZE } from "@/constants/jpeg";
import type { DecodedScan } from "@/types/jpeg";
import type { Preset } from "@/types/pipeline";
import {
  createReferenceGrid,
  forEachBlockInCell,
} from "@/utils/jpeg/coefficients/referenceGrid";
import { createFixtureJpeg } from "@/utils/jpeg/createFixtureJpeg";
import { decodeScan } from "@/utils/jpeg/decodeScan";
import { parseJpegHeaders } from "@/utils/jpeg/parseJpegHeaders";
import { scanSegments } from "@/utils/jpeg/scanSegments";
import bandedShear from "../../../public/presets/banded-shear.json";
import crystalDrift from "../../../public/presets/block-crystal-drift.json";
import dataBloom from "../../../public/presets/block-data-bloom.json";
import frequencyCut from "../../../public/presets/block-frequency-cut.json";
import mosaicEcho from "../../../public/presets/block-mosaic-echo.json";
import checksumRain from "../../../public/presets/checksum-rain.json";
import fineGrain from "../../../public/presets/fine-grain.json";
import memoryStaircase from "../../../public/presets/memory-staircase.json";
import neonFaultline from "../../../public/presets/neon-faultline.json";
import spectralMelt from "../../../public/presets/spectral-melt.json";
import tornFrame from "../../../public/presets/torn-frame.json";
import weave from "../../../public/presets/weave.json";
import { applyJpegPipeline } from "./applyJpegPipeline";
import { presetSchema } from "./pipelineSchema";

const PRESETS: Preset[] = [
  bandedShear,
  fineGrain,
  tornFrame,
  weave,
  crystalDrift,
  dataBloom,
  frequencyCut,
  mosaicEcho,
  neonFaultline,
  spectralMelt,
  memoryStaircase,
  checksumRain,
].map((preset) => presetSchema.parse(preset));

const decode = (bytes: Uint8Array): DecodedScan => {
  const structure = scanSegments(bytes);
  const headers = parseJpegHeaders(bytes, structure);
  return decodeScan(bytes, structure, headers);
};

interface DamageMap {
  cells: Set<number>;
  averageCoverage: number;
}

const buildDamageMap = (before: DecodedScan, after: DecodedScan): DamageMap => {
  const component = before.frame.components[0];
  const grid = createReferenceGrid(before.frame, component);
  const beforePlane = before.coefficients[0];
  const afterPlane = after.coefficients[0];
  const cells = new Set<number>();
  const coverage: number[] = [];

  for (let cell = 0; cell < grid.cellCount; cell += 1) {
    let blocks = 0;
    let changedBlocks = 0;

    forEachBlockInCell(grid, cell, (block) => {
      blocks += 1;
      const offset = block * BLOCK_SIZE;

      for (let frequency = 0; frequency < BLOCK_SIZE; frequency += 1) {
        if (
          beforePlane[offset + frequency] !== afterPlane[offset + frequency]
        ) {
          changedBlocks += 1;
          break;
        }
      }
    });

    if (changedBlocks > 0) {
      cells.add(cell);
      coverage.push(changedBlocks / blocks);
    }
  }

  return {
    cells,
    averageCoverage:
      coverage.reduce((total, value) => total + value, 0) /
      Math.max(1, coverage.length),
  };
};

const develop = (preset: Preset, width: number, height: number): DamageMap => {
  const fixture = createFixtureJpeg({
    width,
    height,
    seed: `preset-resolution-${preset.id}`,
  });
  const result = applyJpegPipeline(fixture.bytes, preset.pipeline);

  expect(result.failedStepId).toBeUndefined();

  return buildDamageMap(decode(fixture.bytes), decode(result.bytes));
};

const jaccard = (left: ReadonlySet<number>, right: ReadonlySet<number>) => {
  const union = new Set([...left, ...right]);
  let intersection = 0;

  for (const value of left) {
    if (right.has(value)) {
      intersection += 1;
    }
  }

  return intersection / Math.max(1, union.size);
};

describe("bundled preset resolution independence", () => {
  describe.each(PRESETS)("$name", (preset) => {
    it("keeps its affected reference regions and macro scale", () => {
      expect(preset.referenceWidth).toBe(320);

      const small = develop(preset, 320, 208);
      const large = develop(preset, 1600, 1040);

      expect(jaccard(small.cells, large.cells)).toBeGreaterThan(0.9);
      expect(large.averageCoverage).toBeGreaterThan(0.75);
    });
  });
});
