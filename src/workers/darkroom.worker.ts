/// <reference lib="webworker" />

import type { MaskPlan } from "@/types/mask";
import type { Pipeline } from "@/types/pipeline";
import { readExifTiff } from "@/utils/exif/jpegExif";
import { parseJpegHeaders } from "@/utils/jpeg/parseJpegHeaders";
import { scanSegments } from "@/utils/jpeg/scanSegments";
import { applyJpegPipeline } from "@/utils/pipeline/applyJpegPipeline";
import { createPriorityScheduler } from "./createPriorityScheduler";
import type { WorkerRequest, WorkerResponse } from "./protocol";

const MAX_PREVIEW_EDGE = 1600;
const THUMBNAIL_EDGE = 220;
const THUMBNAIL_WORKING_EDGE = 1000;

let sourceBytes: Uint8Array | undefined;
let thumbnailSourceBytes: Uint8Array | undefined;
let sourceMimeType = "image/jpeg";

let renderedBytes: Uint8Array | undefined;
let renderedKey: string | undefined;
let renderedFailure: string | undefined;

const post = (message: WorkerResponse, transfer: Transferable[] = []): void => {
  self.postMessage(message, transfer);
};

const toMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const decodeJpeg = async (bytes: Uint8Array): Promise<ImageBitmap> =>
  createImageBitmap(new Blob([bytes as BlobPart], { type: "image/jpeg" }));

const decodeImage = async (
  bytes: Uint8Array,
  mimeType: string,
): Promise<ImageBitmap> =>
  createImageBitmap(new Blob([bytes as BlobPart], { type: mimeType }));

const resizeCanvas = (
  bitmap: ImageBitmap,
  maxEdge: number,
): OffscreenCanvas => {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));

  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(bitmap.width * scale)),
    Math.max(1, Math.round(bitmap.height * scale)),
  );
  const context = canvas.getContext("2d");

  if (context === null) {
    throw new Error("The worker could not obtain a 2d drawing context.");
  }

  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  return canvas;
};

const paint = (bitmap: ImageBitmap, maxEdge: number): ImageBitmap =>
  resizeCanvas(bitmap, maxEdge).transferToImageBitmap();

const runJpegPipeline = (pipeline: Pipeline, maskPlan?: MaskPlan) => {
  if (sourceBytes === undefined) {
    throw new Error("No file has been loaded yet.");
  }

  return applyJpegPipeline(sourceBytes, pipeline, maskPlan);
};

const handleLoad = async (
  request: Extract<WorkerRequest, { type: "load" }>,
): Promise<void> => {
  sourceBytes = new Uint8Array(request.bytes);
  sourceMimeType = request.mimeType || "application/octet-stream";
  thumbnailSourceBytes = undefined;
  renderedBytes = undefined;
  renderedKey = undefined;

  const fullBitmap = await decodeImage(sourceBytes, sourceMimeType);
  if (typeof OffscreenCanvas !== "undefined") {
    const thumbnailCanvas = resizeCanvas(fullBitmap, THUMBNAIL_WORKING_EDGE);

    if (sourceMimeType === "image/jpeg") {
      const thumbnailBlob = await thumbnailCanvas.convertToBlob({
        type: "image/jpeg",
        quality: 0.9,
      });
      thumbnailSourceBytes = new Uint8Array(await thumbnailBlob.arrayBuffer());
    }
  }
  const originalBitmap =
    typeof OffscreenCanvas === "undefined"
      ? fullBitmap
      : paint(fullBitmap, MAX_PREVIEW_EDGE);

  if (originalBitmap !== fullBitmap) {
    fullBitmap.close();
  }

  let width = fullBitmap.width;
  let height = fullBitmap.height;
  let totalMcus = Math.ceil(width / 8) * Math.ceil(height / 8);
  let mcusPerLine = Math.ceil(width / 8);
  let restartInterval = 0;
  let baseline = true;
  let exif: Uint8Array | undefined;

  if (sourceMimeType === "image/jpeg") {
    const structure = scanSegments(sourceBytes);
    const headers = parseJpegHeaders(sourceBytes, structure);
    width = headers.frame.width;
    height = headers.frame.height;
    totalMcus = headers.frame.totalMcus;
    mcusPerLine = headers.frame.mcusPerLine;
    restartInterval = headers.restartInterval;
    baseline = headers.baseline;
    exif = readExifTiff(sourceBytes)?.slice();
  }
  post(
    {
      type: "loaded",
      id: request.id,
      width,
      height,
      byteLength: sourceBytes.length,
      totalMcus,
      mcusPerLine,
      restartInterval,
      baseline,
      originalBitmap,
      exif,
    },
    [originalBitmap],
  );
};

const handleRender = async (
  request: Extract<WorkerRequest, { type: "render" }>,
): Promise<void> => {
  const started = performance.now();
  const { bytes, notes, failedStepId } = runJpegPipeline(
    request.pipeline,
    request.maskPlan,
  );

  renderedBytes = bytes;
  renderedKey = JSON.stringify([request.pipeline, request.maskPlan]);
  renderedFailure = failedStepId;

  let preview: ImageBitmap | undefined;

  try {
    const decoded = await decodeJpeg(bytes);

    if (typeof OffscreenCanvas === "undefined") {
      preview = decoded;
    } else {
      preview = paint(decoded, MAX_PREVIEW_EDGE);
      decoded.close();
    }
  } catch {
    preview = undefined;
  }

  post(
    {
      type: "rendered",
      id: request.id,
      decodable: preview !== undefined,
      bitmap: preview,
      byteLength: bytes.length,
      notes,
      failedStepId,
      durationMs: performance.now() - started,
    },
    preview === undefined ? [] : [preview],
  );
};

const handleThumbnail = async (
  job: Extract<WorkerRequest, { type: "thumbnails" }>["jobs"][number],
  batchId: number,
): Promise<void> => {
  if (sourceBytes === undefined) {
    return;
  }

  let thumbnail: ImageBitmap | undefined;

  try {
    let decoded: ImageBitmap;

    const { bytes } = applyJpegPipeline(
      thumbnailSourceBytes ?? sourceBytes,
      job.pipeline,
    );
    decoded = await decodeJpeg(bytes);

    thumbnail = paint(decoded, THUMBNAIL_EDGE);
    decoded.close();
  } catch {
    thumbnail = undefined;
  }

  post(
    {
      type: "thumbnail",
      id: batchId,
      key: job.key,
      bitmap: thumbnail,
      decodable: thumbnail !== undefined,
    },
    thumbnail === undefined ? [] : [thumbnail],
  );
};

const handleExport = async (
  request: Extract<WorkerRequest, { type: "export" }>,
): Promise<void> => {
  const key = JSON.stringify([request.pipeline, request.maskPlan]);

  let result: {
    bytes: Uint8Array;
    notes: import("@/types/pipeline").PipelineNote[];
    failedStepId?: string;
    mimeType: "image/jpeg" | "image/png";
  };

  if (renderedBytes !== undefined && renderedKey === key) {
    result = {
      bytes: renderedBytes,
      notes: [],
      failedStepId: renderedFailure,
      mimeType: "image/jpeg",
    };
  } else {
    result = {
      ...runJpegPipeline(request.pipeline, request.maskPlan),
      mimeType: "image/jpeg",
    };
  }

  if (request.format === "corrupted-jpeg") {
    if (result.mimeType !== "image/jpeg") {
      throw new Error(
        "Corrupted JPEG is only available when the JPEG engine is selected.",
      );
    }
  } else if (result.mimeType === "image/jpeg") {
    let decoded: ImageBitmap;

    try {
      decoded = await decodeJpeg(result.bytes);
    } catch {
      throw new Error(
        "Safe PNG is unavailable because the corrupted JPEG no longer decodes.",
      );
    }

    if (typeof OffscreenCanvas === "undefined") {
      post(
        {
          type: "exported",
          id: request.id,
          bytes: new ArrayBuffer(0),
          notes: result.notes,
          failedStepId: result.failedStepId,
          mimeType: "image/png",
          bitmap: decoded,
        },
        [decoded],
      );
      return;
    }

    const canvas = new OffscreenCanvas(decoded.width, decoded.height);
    const context = canvas.getContext("2d");

    if (context === null) {
      decoded.close();
      throw new Error("The worker could not obtain a 2d drawing context.");
    }

    context.drawImage(decoded, 0, 0);
    decoded.close();

    const blob = await canvas.convertToBlob({ type: "image/png" });
    result = {
      ...result,
      bytes: new Uint8Array(await blob.arrayBuffer()),
      mimeType: "image/png",
    };
  }

  const copy = Uint8Array.from(result.bytes);

  post(
    {
      type: "exported",
      id: request.id,
      bytes: copy.buffer,
      notes: result.notes,
      failedStepId: result.failedStepId,
      mimeType: result.mimeType,
    },
    [copy.buffer],
  );
};

type RenderRequest = Extract<WorkerRequest, { type: "render" }>;
type ThumbnailJob = Extract<
  WorkerRequest,
  { type: "thumbnails" }
>["jobs"][number];

const scheduler = createPriorityScheduler<RenderRequest, ThumbnailJob>({
  runPriority: async (request) => {
    try {
      await handleRender(request);
    } catch (error) {
      post({ type: "error", id: request.id, message: toMessage(error) });
    }
  },
  runBackground: async (job, batchId) => {
    await handleThumbnail(job, batchId);
  },
  yieldToEvents: () => new Promise((resolve) => setTimeout(resolve, 0)),
});

self.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;

  const fail = (error: unknown) => {
    post({ type: "error", id: request.id, message: toMessage(error) });
  };

  try {
    if (request.type === "unload") {
      sourceBytes = undefined;
      thumbnailSourceBytes = undefined;
      sourceMimeType = "image/jpeg";
      renderedBytes = undefined;
      renderedKey = undefined;
      return;
    }

    if (request.type === "load") {
      void handleLoad(request).catch(fail);
      return;
    }

    if (request.type === "render") {
      scheduler.enqueuePriority(request);
      return;
    }

    if (request.type === "thumbnails") {
      scheduler.replaceBackground(request.id, request.jobs);
      return;
    }

    void handleExport(request).catch(fail);
  } catch (error) {
    fail(error);
  }
});
