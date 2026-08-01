import { toPresetId } from "./toPresetId";

describe("toPresetId", () => {
  describe("when the seed is ordinary text", () => {
    it("lowercases and hyphenates it", () => {
      expect(toPresetId("Banded Shear")).toBe("banded-shear");
    });
  });

  describe("when the seed carries accents", () => {
    it("strips combining marks rather than dropping the letter", () => {
      expect(toPresetId("Zażółć gęślą")).toBe("zazolc-gesla");
    });

    it("transliterates letters NFKD cannot decompose", () => {
      expect(toPresetId("wywoływanie")).toBe("wywolywanie");
      expect(toPresetId("Ærø straße")).toBe("aero-strasse");
    });
  });

  describe("when the seed has punctuation or spacing at the edges", () => {
    it("collapses runs and trims the result", () => {
      expect(toPresetId("  ---hello   world!!  ")).toBe("hello-world");
    });
  });

  describe("when the seed has nothing usable in it", () => {
    it("falls back to a usable id", () => {
      expect(toPresetId("")).toBe("preset");
      expect(toPresetId("!!!")).toBe("preset");
    });
  });
});
