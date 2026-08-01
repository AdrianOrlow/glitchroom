import { describe, expect, it, vi } from "vitest";
import { createPriorityScheduler } from "./createPriorityScheduler";

const deferred = () => {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((next) => {
    resolve = next;
  });

  return { promise, resolve };
};

describe("createPriorityScheduler", () => {
  describe("when priority work arrives between background items", () => {
    it("runs it before the next background item", async () => {
      const events: string[] = [];
      const yielded = deferred();
      const runPriority = vi.fn(async (task: string) => {
        events.push(task);
      });
      const runBackground = vi.fn(async (task: string) => {
        events.push(task);
      });
      const scheduler = createPriorityScheduler({
        runPriority,
        runBackground,
        yieldToEvents: () => yielded.promise,
      });

      scheduler.replaceBackground(1, ["thumbnail-1", "thumbnail-2"]);
      await vi.waitFor(() => expect(events).toEqual(["thumbnail-1"]));

      scheduler.enqueuePriority("main-render");
      yielded.resolve();

      await vi.waitFor(() =>
        expect(events).toEqual(["thumbnail-1", "main-render", "thumbnail-2"]),
      );
    });
  });

  describe("when a newer background batch arrives", () => {
    it("discards the unstarted items from the previous batch", async () => {
      const events: string[] = [];
      const yielded = deferred();
      const scheduler = createPriorityScheduler({
        runPriority: vi.fn(async () => undefined),
        runBackground: vi.fn(async (task: string) => {
          events.push(task);
        }),
        yieldToEvents: () => yielded.promise,
      });

      scheduler.replaceBackground(1, ["old-1", "old-2"]);
      await vi.waitFor(() => expect(events).toEqual(["old-1"]));

      scheduler.replaceBackground(2, ["new-1"]);
      yielded.resolve();

      await vi.waitFor(() => expect(events).toEqual(["old-1", "new-1"]));
    });
  });
});
