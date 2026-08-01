import { act, renderHook } from "@testing-library/react";
import { JPEG_OP_KINDS } from "@/constants/pipeline";
import type { Pipeline } from "@/types/pipeline";
import type { DarkroomSource } from "./useDarkroomWorker";
import { useThumbnailJobs } from "./useThumbnailJobs";

const pipeline: Pipeline = {
  version: 2,
  seed: "test",
  source: "jpeg",
  demosaic: 3,
  steps: [],
};

const source = (name: string): DarkroomSource => ({
  name,
  width: 100,
  height: 100,
  byteLength: 1000,
  totalMcus: 49,
  mcusPerLine: 7,
  restartInterval: 0,
  baseline: true,
});

describe("useThumbnailJobs", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  describe("when the loaded photograph is replaced", () => {
    it("requests fresh thumbnails even when the pipeline did not change", () => {
      const requestThumbnails = vi.fn();
      const { rerender } = renderHook(
        ({ currentSource }) =>
          useThumbnailJobs(pipeline, [], currentSource, requestThumbnails),
        { initialProps: { currentSource: source("first.jpg") } },
      );

      act(() => vi.runAllTimers());
      expect(requestThumbnails).toHaveBeenCalledTimes(1);

      rerender({ currentSource: source("second.jpg") });
      act(() => vi.runAllTimers());

      expect(requestThumbnails).toHaveBeenCalledTimes(2);
    });
  });

  describe("when no photograph is loaded", () => {
    it("does not request thumbnails", () => {
      const requestThumbnails = vi.fn();
      renderHook(() =>
        useThumbnailJobs(pipeline, [], undefined, requestThumbnails),
      );

      act(() => vi.runAllTimers());

      expect(requestThumbnails).not.toHaveBeenCalled();
    });
  });

  describe("when a JPEG is loaded", () => {
    it("previews both entropy and native coefficient operations", () => {
      const requestThumbnails = vi.fn();
      renderHook(() =>
        useThumbnailJobs(pipeline, [], source("image.jpg"), requestThumbnails),
      );

      act(() => vi.runAllTimers());

      expect(requestThumbnails.mock.calls[0][0]).toHaveLength(
        JPEG_OP_KINDS.length,
      );
      expect(
        requestThumbnails.mock.calls[0][0].some((job: { pipeline: Pipeline }) =>
          job.pipeline.steps[0].kind.startsWith("block."),
        ),
      ).toBe(true);
    });
  });
});
