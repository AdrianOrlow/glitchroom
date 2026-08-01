import type { MaskPlan } from "@/types/mask";
import type { Pipeline, PipelineNote } from "@/types/pipeline";

export interface LoadRequest {
  type: "load";
  id: number;
  fileName: string;
  mimeType: string;
  bytes: ArrayBuffer;
}

export interface RenderRequest {
  type: "render";
  id: number;
  pipeline: Pipeline;
  maskPlan?: MaskPlan;
}

export interface ExportRequest {
  type: "export";
  id: number;
  pipeline: Pipeline;
  maskPlan?: MaskPlan;
  format: ExportFormat;
}

export type ExportFormat = "corrupted-jpeg" | "safe-png";

export interface ThumbnailsRequest {
  type: "thumbnails";
  id: number;
  jobs: { key: string; pipeline: Pipeline }[];
}

export interface UnloadRequest {
  type: "unload";
  id: number;
}

export type WorkerRequest =
  | LoadRequest
  | RenderRequest
  | ExportRequest
  | ThumbnailsRequest
  | UnloadRequest;

export interface LoadedResponse {
  type: "loaded";
  id: number;
  width: number;
  height: number;
  byteLength: number;
  totalMcus: number;
  mcusPerLine: number;
  restartInterval: number;
  baseline: boolean;
  originalBitmap?: ImageBitmap;
  exif?: Uint8Array;
}

export interface RenderedResponse {
  type: "rendered";
  id: number;
  decodable: boolean;
  bitmap: ImageBitmap | undefined;
  byteLength: number;
  notes: PipelineNote[];
  failedStepId: string | undefined;
  durationMs: number;
}

export interface ExportedResponse {
  type: "exported";
  id: number;
  bytes: ArrayBuffer;
  notes: PipelineNote[];
  failedStepId: string | undefined;
  mimeType: "image/jpeg" | "image/png";
  bitmap?: ImageBitmap;
}

export interface ErrorResponse {
  type: "error";
  id: number;
  message: string;
}

export interface ThumbnailResponse {
  type: "thumbnail";
  id: number;
  key: string;
  bitmap: ImageBitmap | undefined;
  decodable: boolean;
}

export type WorkerResponse =
  | LoadedResponse
  | RenderedResponse
  | ExportedResponse
  | ThumbnailResponse
  | ErrorResponse;
