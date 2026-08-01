import { act, renderHook, waitFor } from "@testing-library/react";
import { usePipelineStore } from "@/store/pipelineStore";
import type { Pipeline, Preset } from "@/types/pipeline";
import { STORED_PRESETS_KEY } from "@/utils/presets/storedPresets";
import { usePresets } from "./usePresets";

vi.mock("@/utils/presets/loadPresets", () => ({
  loadPresets: vi.fn().mockReturnValue(new Promise(() => undefined)),
  parsePreset: vi.fn(),
  serialisePreset: vi.fn(),
}));

vi.mock("@/utils/browser/downloadBytes", () => ({
  downloadBytes: vi.fn(),
}));

const pipeline: Pipeline = {
  version: 2,
  seed: "original",
  source: "jpeg",
  demosaic: 3,
  steps: [],
};

const preset: Preset = {
  id: "bundled",
  name: "Bundled",
  pipeline,
};

describe("usePresets", () => {
  beforeEach(() => localStorage.clear());

  describe("when an applied preset is unchanged", () => {
    it("keeps it selected", async () => {
      const { result } = renderHook(() => usePresets(pipeline));

      act(() => result.current.applyPreset(preset));

      await waitFor(() => expect(result.current.selectedPreset).toBe(preset));
      expect(result.current.isPresetModified).toBe(false);
    });
  });

  describe("when an applied preset is deselected", () => {
    it("clears the selection and resets the pipeline while preserving its seed", () => {
      const presetPipeline: Pipeline = {
        ...pipeline,
        seed: "preset-seed",
        steps: [
          {
            id: "mutation",
            kind: "jpeg.byteMutation",
            enabled: true,
            params: {
              events: 5,
              burst: 1,
              rangeStart: 0,
              rangeEnd: 100,
              mode: "xor",
              amount: 16,
            },
          },
        ],
      };
      const selected: Preset = { ...preset, pipeline: presetPipeline };
      const { result } = renderHook(() => usePresets(presetPipeline));

      act(() => result.current.applyPreset(selected));
      act(() => result.current.deselectPreset());

      expect(result.current.selectedPreset).toBeUndefined();
      expect(usePipelineStore.getState().pipeline.steps).toEqual([]);
      expect(usePipelineStore.getState().pipeline.seed).toBe("preset-seed");
    });
  });

  describe("when the pipeline of an applied preset changes", () => {
    it("treats it as a modified preset without changing the original", () => {
      const { result, rerender } = renderHook(
        ({ currentPipeline }) => usePresets(currentPipeline),
        { initialProps: { currentPipeline: pipeline } },
      );

      act(() => result.current.applyPreset(preset));
      const changed = { ...pipeline, seed: "changed" };
      rerender({ currentPipeline: changed });

      expect(result.current.isPresetModified).toBe(true);
      expect(result.current.selectedPreset?.pipeline).toBe(pipeline);
    });

    it("can restore the selected preset's original pipeline", () => {
      const changed = { ...pipeline, seed: "changed" };
      const { result } = renderHook(() => usePresets(changed));

      act(() => result.current.applyPreset(preset));
      act(() => usePipelineStore.getState().replacePipeline(changed));
      act(() => result.current.restoreSelectedPreset());

      expect(result.current.selectedPreset).toBe(preset);
      expect(usePipelineStore.getState().pipeline).toBe(pipeline);
    });
  });

  describe("when a custom preset is saved", () => {
    it("persists the current pipeline and selects the new preset", () => {
      const changed = { ...pipeline, seed: "changed" };
      const { result } = renderHook(() => usePresets(changed));

      act(() => result.current.savePreset("My look"));

      expect(result.current.selectedPreset).toMatchObject({
        id: "custom-my-look",
        name: "My look",
        pipeline: changed,
      });
      expect(localStorage.getItem(STORED_PRESETS_KEY)).toContain("My look");
    });

    it("can overwrite its selected custom preset", () => {
      const changed = { ...pipeline, seed: "changed" };
      const { result, rerender } = renderHook(
        ({ currentPipeline }) => usePresets(currentPipeline),
        { initialProps: { currentPipeline: pipeline } },
      );

      act(() => result.current.savePreset("My look"));
      rerender({ currentPipeline: changed });
      act(() => result.current.overwriteSelectedPreset());

      expect(result.current.selectedPreset?.pipeline).toEqual(changed);
      expect(localStorage.getItem(STORED_PRESETS_KEY)).toContain("changed");
      expect(result.current.isPresetModified).toBe(false);
    });
  });

  describe("when a custom preset is deleted", () => {
    it("removes it from local storage and clears its selection", () => {
      const { result } = renderHook(() => usePresets(pipeline));

      act(() => result.current.savePreset("Temporary"));
      const saved = result.current.selectedPreset as Preset;
      act(() => result.current.deletePreset(saved));

      expect(result.current.selectedPreset).toBeUndefined();
      expect(result.current.customPresetIds).toEqual([]);
      expect(localStorage.getItem(STORED_PRESETS_KEY)).toBe("[]");
    });
  });
});
