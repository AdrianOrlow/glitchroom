import {
  extendCoefficient,
  magnitudeCategory,
  toCoefficientBits,
} from "./coefficientBits";

describe("coefficient bit coding", () => {
  describe("magnitudeCategory", () => {
    describe("when the value is zero", () => {
      it("returns category 0", () => {
        expect(magnitudeCategory(0)).toBe(0);
      });
    });

    describe("when the value is a power of two boundary", () => {
      it("returns the number of bits needed for the magnitude", () => {
        expect(magnitudeCategory(1)).toBe(1);
        expect(magnitudeCategory(-1)).toBe(1);
        expect(magnitudeCategory(2)).toBe(2);
        expect(magnitudeCategory(3)).toBe(2);
        expect(magnitudeCategory(4)).toBe(3);
        expect(magnitudeCategory(-255)).toBe(8);
        expect(magnitudeCategory(2047)).toBe(11);
      });
    });
  });

  describe("when a coefficient is encoded and extended back", () => {
    it("round-trips every value in the 12-bit coefficient range", () => {
      for (let value = -2048; value <= 2047; value += 1) {
        const category = magnitudeCategory(value);
        const bits = toCoefficientBits(value, category);

        expect(bits).toBeGreaterThanOrEqual(0);
        expect(bits).toBeLessThan(1 << Math.max(category, 1));
        expect(extendCoefficient(bits, category)).toBe(value);
      }
    });
  });

  describe("when extending a known pattern from the specification", () => {
    it("reads the top half of the range as positive", () => {
      expect(extendCoefficient(0b11, 2)).toBe(3);
      expect(extendCoefficient(0b10, 2)).toBe(2);
    });

    it("reads the bottom half of the range as negative", () => {
      expect(extendCoefficient(0b01, 2)).toBe(-2);
      expect(extendCoefficient(0b00, 2)).toBe(-3);
    });
  });
});
