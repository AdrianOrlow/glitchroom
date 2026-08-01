import { createRng } from "./createRng";
import { createSeed } from "./createSeed";

describe("createSeed", () => {
  describe("when a seed is generated", () => {
    it("reads as two words and a number", () => {
      expect(createSeed()).toMatch(/^[a-z]+-[a-z]+-\d{1,2}$/);
    });

    it("differs between calls", () => {
      const seeds = new Set(Array.from({ length: 40 }, () => createSeed()));

      expect(seeds.size).toBeGreaterThan(30);
    });
  });

  describe("when a generated seed is fed to the PRNG", () => {
    it("still produces a reproducible stream", () => {
      const seed = createSeed();
      const rngA = createRng(seed);
      const rngB = createRng(seed);

      for (let index = 0; index < 8; index += 1) {
        expect(rngA.nextUint32()).toBe(rngB.nextUint32());
      }
    });
  });
});
