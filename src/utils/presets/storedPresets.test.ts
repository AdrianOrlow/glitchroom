import type { Preset } from "@/types/pipeline";
import {
  loadStoredPresets,
  STORED_PRESETS_KEY,
  storePresets,
} from "./storedPresets";

const preset: Preset = {
  id: "custom-soft-glitch",
  name: "Soft glitch",
  pipeline: {
    version: 2,
    seed: "soft",
    source: "jpeg",
    demosaic: 3,
    steps: [],
  },
};

describe("stored presets", () => {
  beforeEach(() => localStorage.clear());

  describe("when presets are saved", () => {
    it("round-trips them through local storage", () => {
      expect(storePresets([preset])).toBe(true);
      expect(loadStoredPresets()).toEqual([preset]);
    });
  });

  describe("when storage contains malformed data", () => {
    it("ignores entries that are not valid presets", () => {
      localStorage.setItem(
        STORED_PRESETS_KEY,
        JSON.stringify([preset, { id: "broken" }]),
      );

      expect(loadStoredPresets()).toEqual([preset]);
    });

    it("returns an empty collection for invalid JSON", () => {
      localStorage.setItem(STORED_PRESETS_KEY, "not-json");

      expect(loadStoredPresets()).toEqual([]);
    });
  });
});
