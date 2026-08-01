import { useCallback, useEffect, useRef, useState } from "react";
import type { MaskPlan } from "@/types/mask";
import type { Pipeline, PipelineNote } from "@/types/pipeline";
import {
  createDarkroomClient,
  type DarkroomClient,
  type ThumbnailJob,
} from "@/workers/createDarkroomClient";
import type { ExportFormat, LoadedResponse } from "@/workers/protocol";

export interface DarkroomSource extends Omit<LoadedResponse, "type" | "id"> {
  name: string;
}

export interface PreviewState {
  bitmap: ImageBitmap | undefined;
  decodable: boolean;
  isRendering: boolean;
  byteLength: number;
  durationMs: number;
  notes: PipelineNote[];
  failedStepId: string | undefined;
}

export interface ThumbnailState {
  bitmap: ImageBitmap | undefined;
  decodable: boolean;
}

const initialPreview: PreviewState = {
  bitmap: undefined,
  decodable: true,
  isRendering: false,
  byteLength: 0,
  durationMs: 0,
  notes: [],
  failedStepId: undefined,
};

export const RENDER_DEBOUNCE_MS = 250;

export const useDarkroomWorker = (pipeline: Pipeline, maskPlan?: MaskPlan) => {
  const clientRef = useRef<DarkroomClient | undefined>(undefined);
  const [source, setSource] = useState<DarkroomSource | undefined>(undefined);
  const [preview, setPreview] = useState<PreviewState>(initialPreview);
  const [thumbnails, setThumbnails] = useState<
    Record<string, ThumbnailState | undefined>
  >({});
  const [error, setError] = useState<string | undefined>(undefined);

  useEffect(() => {
    const client = createDarkroomClient({
      onRendered: (response) => {
        setPreview({
          bitmap: response.bitmap,
          decodable: response.decodable,
          isRendering: false,
          byteLength: response.byteLength,
          durationMs: response.durationMs,
          notes: response.notes,
          failedStepId: response.failedStepId,
        });
      },
      onThumbnail: (response) => {
        setThumbnails((current) => ({
          ...current,
          [response.key]: {
            bitmap: response.bitmap,
            decodable: response.decodable,
          },
        }));
      },
      onError: (message) => {
        setError(message);
        setPreview((current) => ({ ...current, isRendering: false }));
      },
    });

    clientRef.current = client;

    return () => {
      client.dispose();
      clientRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    if (source === undefined) {
      return;
    }

    setPreview((current) => ({ ...current, isRendering: true }));
    const timer = globalThis.setTimeout(() => {
      clientRef.current?.requestRender(pipeline, maskPlan);
    }, RENDER_DEBOUNCE_MS);

    return () => globalThis.clearTimeout(timer);
  }, [pipeline, maskPlan, source]);

  const loadFile = useCallback(async (file: File) => {
    setError(undefined);
    setThumbnails({});

    try {
      const buffer = await file.arrayBuffer();
      const loaded = await clientRef.current!.load(
        buffer,
        file.name,
        file.type,
      );

      setSource({
        name: file.name,
        width: loaded.width,
        height: loaded.height,
        byteLength: loaded.byteLength,
        totalMcus: loaded.totalMcus,
        mcusPerLine: loaded.mcusPerLine,
        restartInterval: loaded.restartInterval,
        baseline: loaded.baseline,
        originalBitmap: loaded.originalBitmap,
        exif: loaded.exif,
      });
    } catch (cause) {
      setSource(undefined);
      setError(
        cause instanceof Error
          ? `${file.name} could not be read: ${cause.message}`
          : String(cause),
      );
    }
  }, []);

  const unloadFile = useCallback(() => {
    clientRef.current?.unload();
    setSource(undefined);
    setPreview(initialPreview);
    setThumbnails({});
    setError(undefined);
  }, []);

  const requestThumbnails = useCallback((jobs: ThumbnailJob[]) => {
    setThumbnails((current) => {
      const pending = { ...current };

      for (const job of jobs) {
        pending[job.key] = undefined;
      }

      return pending;
    });
    clientRef.current?.requestThumbnails(jobs);
  }, []);

  const exportBytes = useCallback(
    async (format: ExportFormat) =>
      clientRef.current?.exportBytes(pipeline, maskPlan, format),
    [pipeline, maskPlan],
  );

  return {
    source,
    preview,
    thumbnails,
    error,
    loadFile,
    unloadFile,
    requestThumbnails,
    exportBytes,
  };
};
