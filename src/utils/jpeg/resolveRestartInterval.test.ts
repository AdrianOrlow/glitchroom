import {
  assumedMcusPerLine,
  resolveRestartIntervalMcu,
} from "./resolveRestartInterval";

describe("resolveRestartIntervalMcu", () => {
  describe("when the band density is the same at two resolutions", () => {
    it("produces intervals in proportion to the MCU row length", () => {
      const requested = 10;
      const large = resolveRestartIntervalMcu(375, 375 * 250, requested);
      const small = resolveRestartIntervalMcu(64, 64 * 43, requested);

      expect(large).toBe(38);
      expect(small).toBe(6);

      for (const [mcusPerLine, interval] of [
        [375, large],
        [64, small],
      ]) {
        const achieved = mcusPerLine / interval;

        expect(Math.abs(achieved - requested) / requested).toBeLessThan(0.1);
      }
    });
  });

  describe("when one band per row is asked for", () => {
    it("makes each MCU row its own segment", () => {
      expect(resolveRestartIntervalMcu(375, 90_000, 1)).toBe(375);
    });
  });

  describe("when fewer than one band per row is asked for", () => {
    it("lets a segment span several rows", () => {
      expect(resolveRestartIntervalMcu(64, 4096, 0.25)).toBe(256);
    });
  });

  describe("when the density is zero", () => {
    it("means no restart markers at all", () => {
      expect(resolveRestartIntervalMcu(375, 90_000, 0)).toBe(0);
      expect(resolveRestartIntervalMcu(375, 90_000, -3)).toBe(0);
    });
  });

  describe("when the density is extreme", () => {
    it("never drops below one MCU per segment", () => {
      expect(resolveRestartIntervalMcu(64, 4096, 10_000)).toBe(1);
    });

    it("never exceeds the frame", () => {
      expect(resolveRestartIntervalMcu(64, 10, 0.001)).toBe(10);
    });
  });

  describe("when the frame is a single MCU", () => {
    it("still returns a usable interval", () => {
      expect(resolveRestartIntervalMcu(1, 1, 4)).toBe(1);
    });
  });
});

describe("assumedMcusPerLine", () => {
  describe("when migrating a recipe with no recorded width", () => {
    it("assumes the 16-pixel MCU of 4:2:0", () => {
      expect(assumedMcusPerLine(6000)).toBe(375);
      expect(assumedMcusPerLine(1024)).toBe(64);
    });

    it("rounds a partial MCU up, as the format does", () => {
      expect(assumedMcusPerLine(17)).toBe(2);
    });
  });
});
