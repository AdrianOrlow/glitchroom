import type { MaskPlan } from "@/types/mask";
import type { Pipeline } from "@/types/pipeline";
import type {
  ExportedResponse,
  ExportFormat,
  LoadedResponse,
  RenderedResponse,
  ThumbnailResponse,
  WorkerResponse,
} from "./protocol";

export interface ThumbnailJob {
  key: string;
  pipeline: Pipeline;
}

export interface DarkroomClientHandlers {
  onRendered: (response: RenderedResponse) => void;
  onThumbnail: (response: ThumbnailResponse) => void;
  onError: (message: string) => void;
}

export interface DarkroomClient {
  load: (
    bytes: ArrayBuffer,
    fileName: string,
    mimeType?: string,
  ) => Promise<LoadedResponse>;
  unload: () => void;
  requestRender: (pipeline: Pipeline, maskPlan?: MaskPlan) => void;
  requestThumbnails: (jobs: ThumbnailJob[]) => void;
  exportBytes: (
    pipeline: Pipeline,
    maskPlan: MaskPlan | undefined,
    format: ExportFormat,
  ) => Promise<ExportedResponse>;
  dispose: () => void;
}

interface PendingRequest {
  resolve: (response: WorkerResponse) => void;
  reject: (error: Error) => void;
}

export const createDarkroomClient = (
  handlers: DarkroomClientHandlers,
): DarkroomClient => {
  const worker = new Worker(new URL("./darkroom.worker.ts", import.meta.url), {
    type: "module",
  });

  const pending = new Map<number, PendingRequest>();
  const renderIds = new Set<number>();

  let nextId = 1;
  let renderInFlight = false;
  let queuedPipeline: Pipeline | undefined;
  let queuedMaskPlan: MaskPlan | undefined;
  let thumbnailBatchId = 0;

  const flushRender = (): void => {
    if (renderInFlight || queuedPipeline === undefined) {
      return;
    }

    const pipeline = queuedPipeline;
    const maskPlan = queuedMaskPlan;
    const id = nextId;

    queuedPipeline = undefined;
    nextId += 1;
    renderInFlight = true;
    renderIds.add(id);

    worker.postMessage({ type: "render", id, pipeline, maskPlan });
  };

  worker.addEventListener("message", (event: MessageEvent<WorkerResponse>) => {
    const response = event.data;

    if (response.type === "thumbnail") {
      if (response.id === thumbnailBatchId) {
        handlers.onThumbnail(response);
      }

      return;
    }

    if (response.type === "rendered") {
      renderIds.delete(response.id);
      renderInFlight = false;
      handlers.onRendered(response);
      flushRender();
      return;
    }

    if (response.type === "error" && renderIds.has(response.id)) {
      renderIds.delete(response.id);
      renderInFlight = false;
      handlers.onError(response.message);
      flushRender();
      return;
    }

    const request = pending.get(response.id);

    if (request === undefined) {
      return;
    }

    pending.delete(response.id);

    if (response.type === "error") {
      request.reject(new Error(response.message));
      return;
    }

    request.resolve(response);
  });

  const send = <TResponse extends WorkerResponse>(
    build: (id: number) => { message: object; transfer?: Transferable[] },
  ): Promise<TResponse> =>
    new Promise<TResponse>((resolve, reject) => {
      const id = nextId;
      nextId += 1;

      pending.set(id, {
        resolve: resolve as (response: WorkerResponse) => void,
        reject,
      });

      const { message, transfer } = build(id);
      worker.postMessage(message, transfer ?? []);
    });

  return {
    load: (bytes, fileName, mimeType = "image/jpeg") =>
      send<LoadedResponse>((id) => ({
        message: { type: "load", id, fileName, mimeType, bytes },
        transfer: [bytes],
      })),

    unload: () => {
      worker.postMessage({ type: "unload", id: nextId });
      nextId += 1;
    },

    requestRender: (pipeline, maskPlan) => {
      queuedPipeline = pipeline;
      queuedMaskPlan = maskPlan;
      flushRender();
    },

    requestThumbnails: (jobs) => {
      thumbnailBatchId = nextId;
      nextId += 1;

      worker.postMessage({ type: "thumbnails", id: thumbnailBatchId, jobs });
    },

    exportBytes: (pipeline, maskPlan, format) =>
      send<ExportedResponse>((id) => ({
        message: { type: "export", id, pipeline, maskPlan, format },
      })),

    dispose: () => {
      pending.clear();
      renderIds.clear();
      worker.terminate();
    },
  };
};
