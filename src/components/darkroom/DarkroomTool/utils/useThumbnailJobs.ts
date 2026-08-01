import { useEffect } from "react";
import { operationThumbnailKey } from "@/components/darkroom/OperationPicker/OperationPicker";
import { presetThumbnailKey } from "@/components/darkroom/PresetBar/PresetBar";
import { JPEG_OP_KINDS } from "@/constants/pipeline";
import type { Pipeline, Preset } from "@/types/pipeline";
import { createStep } from "@/utils/pipeline/createStep";
import type { ThumbnailJob } from "@/workers/createDarkroomClient";
import type { DarkroomSource } from "./useDarkroomWorker";

const DEBOUNCE_MS = 500;

export const useThumbnailJobs = (
  pipeline: Pipeline,
  presets: Preset[],
  source: DarkroomSource | undefined,
  requestThumbnails: (jobs: ThumbnailJob[]) => void,
) => {
  useEffect(() => {
    if (source === undefined) {
      return;
    }

    const timer = globalThis.setTimeout(() => {
      const operationJobs: ThumbnailJob[] = JPEG_OP_KINDS.map((kind) => ({
        key: operationThumbnailKey(kind),
        pipeline: {
          ...pipeline,
          steps: [...pipeline.steps, createStep(pipeline.steps, kind)],
        },
      }));

      const presetJobs: ThumbnailJob[] = presets.map((preset) => ({
        key: presetThumbnailKey(preset.id),
        pipeline: preset.pipeline,
      }));

      requestThumbnails([...operationJobs, ...presetJobs]);
    }, DEBOUNCE_MS);

    return () => globalThis.clearTimeout(timer);
  }, [pipeline, presets, source, requestThumbnails]);
};
