import { act, renderHook } from "@testing-library/react";
import type { Pipeline } from "@/types/pipeline";
import { useDarkroomWorker } from "./useDarkroomWorker";

const client = vi.hoisted(() => ({
  load: vi.fn().mockResolvedValue({
    type: "loaded" as const,
    id: 1,
    width: 100,
    height: 80,
    byteLength: 1000,
    totalMcus: 42,
    mcusPerLine: 7,
    restartInterval: 0,
    baseline: true,
  }),
  unload: vi.fn(),
  requestRender: vi.fn(),
  requestThumbnails: vi.fn(),
  exportBytes: vi.fn(),
  dispose: vi.fn(),
}));

vi.mock("@/workers/createDarkroomClient", () => ({
  createDarkroomClient: vi.fn(() => client),
}));

const buildPipeline = (seed: string): Pipeline => ({
  version: 2,
  seed,
  source: "jpeg",
  demosaic: 3,
  steps: [],
});

describe("useDarkroomWorker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    client.requestRender.mockClear();
  });

  afterEach(() => vi.useRealTimers());

  describe("when the pipeline changes repeatedly", () => {
    it("renders only its final state after the interaction settles", async () => {
      const { result, rerender } = renderHook(
        ({ pipeline }) => useDarkroomWorker(pipeline),
        { initialProps: { pipeline: buildPipeline("first") } },
      );

      await act(async () => {
        await result.current.loadFile({
          name: "source.jpg",
          arrayBuffer: async () => new ArrayBuffer(2),
        } as unknown as File);
      });

      rerender({ pipeline: buildPipeline("second") });
      rerender({ pipeline: buildPipeline("final") });

      act(() => vi.runAllTimers());

      expect(client.requestRender).toHaveBeenCalledTimes(1);
      expect(client.requestRender).toHaveBeenCalledWith(
        buildPipeline("final"),
        undefined,
      );
    });
  });
});
