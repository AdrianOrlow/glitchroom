import { createRng } from "./createRng";

const drawUint32s = (seed: string, count: number): number[] => {
  const rng = createRng(seed);

  return Array.from({ length: count }, () => rng.nextUint32());
};

describe("createRng", () => {
  describe("when the same seed is used twice", () => {
    it("produces an identical sequence", () => {
      expect(drawUint32s("hydrargyrum", 64)).toEqual(
        drawUint32s("hydrargyrum", 64),
      );
    });
  });

  describe("when the seed differs by a single character", () => {
    it("produces a different sequence", () => {
      expect(drawUint32s("hydrargyrum", 32)).not.toEqual(
        drawUint32s("hydrargyrun", 32),
      );
    });
  });

  describe("when the seed is empty", () => {
    it("still produces a usable, repeatable sequence", () => {
      const first = drawUint32s("", 16);

      expect(first).toEqual(drawUint32s("", 16));
      expect(new Set(first).size).toBeGreaterThan(1);
    });
  });

  describe("when drawing uint32 values", () => {
    it("stays inside the unsigned 32-bit range", () => {
      for (const value of drawUint32s("range", 512)) {
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(0xff_ff_ff_ff);
      }
    });
  });

  describe("when drawing floats", () => {
    it("stays inside [0, 1) and covers both halves of the range", () => {
      const rng = createRng("floats");
      const values = Array.from({ length: 512 }, () => rng.nextFloat());

      for (const value of values) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }

      expect(values.some((value) => value < 0.5)).toBe(true);
      expect(values.some((value) => value >= 0.5)).toBe(true);
    });
  });

  describe("when drawing bytes", () => {
    it("stays inside [0, 256)", () => {
      const rng = createRng("bytes");

      for (let index = 0; index < 512; index += 1) {
        const value = rng.nextByte();

        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(256);
      }
    });
  });

  describe("when drawing bounded integers", () => {
    it("stays inside [min, max)", () => {
      const rng = createRng("ints");

      for (let index = 0; index < 512; index += 1) {
        const value = rng.nextInt(10, 20);

        expect(value).toBeGreaterThanOrEqual(10);
        expect(value).toBeLessThan(20);
      }
    });

    it("returns the lower bound when the range is empty or inverted", () => {
      const rng = createRng("ints");

      expect(rng.nextInt(7, 7)).toBe(7);
      expect(rng.nextInt(7, 3)).toBe(7);
    });
  });

  describe("when a stream is forked", () => {
    it("gives each label an independent but repeatable sequence", () => {
      const parent = createRng("root");
      const forkA = parent.fork("step-a");
      const forkB = parent.fork("step-b");

      const drawA = Array.from({ length: 16 }, () => forkA.nextUint32());
      const drawB = Array.from({ length: 16 }, () => forkB.nextUint32());

      const replayA = createRng("root").fork("step-a");
      const replayedA = Array.from({ length: 16 }, () => replayA.nextUint32());

      expect(drawA).not.toEqual(drawB);
      expect(drawA).toEqual(replayedA);
    });

    it("does not consume draws from the parent stream", () => {
      const withoutFork = createRng("root");
      const before = withoutFork.nextUint32();

      const withFork = createRng("root");
      withFork.fork("noise").nextUint32();

      expect(withFork.nextUint32()).toBe(before);
    });
  });
});
