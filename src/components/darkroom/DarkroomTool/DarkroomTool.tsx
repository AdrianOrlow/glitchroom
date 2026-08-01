import { useMemo, useState } from "react";
import DropZone from "@/components/darkroom/DropZone/DropZone";
import ExportBar from "@/components/darkroom/ExportBar/ExportBar";
import MaskEditor from "@/components/darkroom/MaskEditor/MaskEditor";
import OperationPicker from "@/components/darkroom/OperationPicker/OperationPicker";
import PipelineEditor from "@/components/darkroom/PipelineEditor/PipelineEditor";
import PresetBar from "@/components/darkroom/PresetBar/PresetBar";
import PreviewCanvas from "@/components/darkroom/PreviewCanvas/PreviewCanvas";
import SeedField from "@/components/darkroom/SeedField/SeedField";

import { JPEG_OP_KINDS } from "@/constants/pipeline";
import { useMaskStore } from "@/store/maskStore";
import { usePipelineStore } from "@/store/pipelineStore";
import {
  downloadBytes,
  withFileNameSuffix,
} from "@/utils/browser/downloadBytes";
import { imageBitmapToPng } from "@/utils/browser/imageBitmapToPng";
import {
  embedExifSoftware,
  resolveSoftwareCredit,
  stampSoftwareIntoTiff,
} from "@/utils/exif/jpegExif";
import { embedXmp } from "@/utils/jpeg/embedXmp";
import { buildXmpPacket } from "@/utils/pipeline/buildXmpPacket";
import { encodePipelineToHash } from "@/utils/pipeline/serializePipeline";
import { embedPngMetadata } from "@/utils/png/embedPngMetadata";
import type { ExportFormat } from "@/workers/protocol";
import { useDarkroomWorker } from "./utils/useDarkroomWorker";
import { usePresets } from "./utils/usePresets";
import { useRecipeFromUrl } from "./utils/useRecipeFromUrl";
import { useThumbnailJobs } from "./utils/useThumbnailJobs";

const DarkroomTool = () => {
  const pipeline = usePipelineStore((state) => state.pipeline);
  const addStep = usePipelineStore((state) => state.addStep);
  const removeStep = usePipelineStore((state) => state.removeStep);
  const duplicateStep = usePipelineStore((state) => state.duplicateStep);
  const toggleStep = usePipelineStore((state) => state.toggleStep);
  const moveStep = usePipelineStore((state) => state.moveStep);
  const updateStepParams = usePipelineStore((state) => state.updateStepParams);
  const masks = useMaskStore((state) => state.masks);
  const stepMasks = useMaskStore((state) => state.stepMasks);
  const addMask = useMaskStore((state) => state.addMask);
  const updateMask = useMaskStore((state) => state.updateMask);
  const removeMask = useMaskStore((state) => state.removeMask);
  const setStepMask = useMaskStore((state) => state.setStepMask);
  const clearMasks = useMaskStore((state) => state.clearMasks);
  const setSeed = usePipelineStore((state) => state.setSeed);
  const randomizeSeed = usePipelineStore((state) => state.randomizeSeed);
  const randomizePipeline = usePipelineStore(
    (state) => state.randomizePipeline,
  );
  const randomizePipelineValues = usePipelineStore(
    (state) => state.randomizePipelineValues,
  );
  const randomizeStepValues = usePipelineStore(
    (state) => state.randomizeStepValues,
  );
  const restoreOriginal = usePipelineStore((state) => state.restoreOriginal);

  useRecipeFromUrl();

  const maskPlan = useMemo(() => ({ masks, stepMasks }), [masks, stepMasks]);

  const maskUsage = useMemo(() => {
    const counts: Record<string, number> = {};

    for (const step of pipeline.steps) {
      const maskId = stepMasks[step.id];

      if (maskId !== undefined) {
        counts[maskId] = (counts[maskId] ?? 0) + 1;
      }
    }

    return counts;
  }, [pipeline.steps, stepMasks]);

  const {
    source,
    preview,
    thumbnails,
    error,
    loadFile,
    unloadFile,
    requestThumbnails,
    exportBytes,
  } = useDarkroomWorker(pipeline, maskPlan);

  const {
    presets,
    customPresetIds,
    selectedPreset,
    isPresetModified,
    errorMessage: presetError,
    applyPreset,
    deselectPreset,
    restoreSelectedPreset,
    importPreset,
    exportPreset,
    savePreset,
    overwriteSelectedPreset,
    deletePreset,
  } = usePresets(pipeline);

  useThumbnailJobs(pipeline, presets, source, requestThumbnails);

  const [drawingMaskId, setDrawingMaskId] = useState<string | undefined>(
    undefined,
  );
  const [exportingFormat, setExportingFormat] = useState<ExportFormat>();
  const [exportError, setExportError] = useState<string | undefined>(undefined);

  const handleFile = (file: File) => {
    if (file.type !== "image/jpeg" && !/\.jpe?g$/i.test(file.name)) {
      setExportError(
        "glitchroom works on JPEG data. Choose a .jpg or .jpeg file.",
      );
      return;
    }

    setExportError(undefined);
    void loadFile(file);
  };

  const handleExport = async (format: ExportFormat) => {
    if (source === undefined || preview.failedStepId !== undefined) {
      return;
    }

    setExportingFormat(format);
    setExportError(undefined);

    try {
      const exported = await exportBytes(format);

      if (exported === undefined) {
        return;
      }

      const hash = await encodePipelineToHash(pipeline);
      let bytes: Uint8Array;

      if (exported.bitmap === undefined) {
        bytes = new Uint8Array(exported.bytes);
      } else {
        try {
          bytes = await imageBitmapToPng(exported.bitmap);
        } finally {
          exported.bitmap.close();
        }
      }

      let annotated: Uint8Array = bytes;

      try {
        if (exported.mimeType === "image/jpeg") {
          annotated = embedExifSoftware(
            embedXmp(bytes, buildXmpPacket(pipeline, hash)),
          );
        } else {
          annotated = embedPngMetadata(bytes, {
            software: resolveSoftwareCredit(source.exif),
            exif:
              source.exif === undefined
                ? undefined
                : stampSoftwareIntoTiff(source.exif),
          });
        }
      } catch (cause) {
        setExportError(
          `Exported without embedded metadata: ${cause instanceof Error ? cause.message : String(cause)}`,
        );
      }

      downloadBytes(
        annotated,
        exported.mimeType === "image/png"
          ? `${source.name.replace(/\.[^.]+$/, "")}-glitchroom-safe.png`
          : withFileNameSuffix(source.name, "-glitchroom-corrupted"),
        exported.mimeType,
      );
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setExportingFormat(undefined);
    }
  };

  const message = error ?? exportError;

  const banner = message ? (
    <p className="rounded-2xl border border-red-900 bg-red-950/40 px-4 py-3 text-xs text-red-300">
      {message}
    </p>
  ) : undefined;

  if (source === undefined) {
    return (
      <div className="flex flex-col gap-4 p-6 lg:h-full lg:overflow-hidden">
        {banner}
        <DropZone
          onFile={handleFile}
          accept="image/jpeg,.jpg,.jpeg"
          label="Drop a JPEG, or choose one"
          hint="Parsed and mutated entirely in this tab. Nothing is uploaded."
          className="min-h-[60vh] lg:min-h-0 lg:flex-1"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-6 lg:h-full lg:overflow-hidden">
      {banner}

      <div className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-4 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex min-h-0 min-w-0 flex-col gap-4">
          <ExportBar
            source={source}
            decodable={preview.decodable}
            byteLength={preview.byteLength}
            durationMs={preview.durationMs}
            isRendering={preview.isRendering}
            exportingFormat={exportingFormat}
            canExport={preview.failedStepId === undefined}
            onExport={(format) => void handleExport(format)}
          />

          <PreviewCanvas
            bitmap={preview.bitmap}
            originalBitmap={source.originalBitmap}
            decodable={preview.decodable}
            isRendering={preview.isRendering}
            isStale={preview.failedStepId !== undefined}
            masks={masks}
            drawingMaskId={drawingMaskId}
            onFile={handleFile}
            onRevert={restoreOriginal}
            onRemove={() => {
              unloadFile();
              clearMasks();
            }}
            onMaskDrawn={(id, region) => {
              updateMask(id, region);
              setDrawingMaskId(undefined);
            }}
          />
        </div>

        <aside className="darkroom-scrollbar flex min-w-0 flex-col gap-4 lg:min-h-0 lg:overflow-x-hidden lg:overflow-y-auto lg:overscroll-contain lg:pr-1">
          <SeedField
            seed={pipeline.seed}
            onChange={setSeed}
            onRandomize={randomizeSeed}
          />

          <MaskEditor
            masks={masks}
            usage={maskUsage}
            drawingMaskId={drawingMaskId}
            onAdd={() => setDrawingMaskId(addMask())}
            onUpdate={updateMask}
            onRemove={(id) => {
              removeMask(id);
              setDrawingMaskId((current) =>
                current === id ? undefined : current,
              );
            }}
            onDraw={setDrawingMaskId}
          />

          <PresetBar
            presets={presets}
            customPresetIds={customPresetIds}
            selectedPreset={selectedPreset}
            isPresetModified={isPresetModified}
            canSave={pipeline.steps.length > 0}
            thumbnails={thumbnails}
            errorMessage={presetError}
            onApply={applyPreset}
            onDeselect={deselectPreset}
            onRestore={restoreSelectedPreset}
            onSave={savePreset}
            onOverwrite={overwriteSelectedPreset}
            onDelete={deletePreset}
            onImport={(file) => void importPreset(file)}
            onExport={exportPreset}
          />

          <PipelineEditor
            pipeline={pipeline}
            notes={preview.notes}
            failedStepId={preview.failedStepId}
            frame={source}
            onRemoveStep={removeStep}
            onDuplicateStep={duplicateStep}
            onToggleStep={toggleStep}
            onMoveStep={moveStep}
            onParamsChange={updateStepParams}
            masks={masks}
            stepMasks={stepMasks}
            onStepMaskChange={setStepMask}
            onRandomize={randomizePipeline}
            onRandomizeValues={randomizePipelineValues}
            onRandomizeStepValues={randomizeStepValues}
          >
            <OperationPicker
              kinds={JPEG_OP_KINDS}
              thumbnails={thumbnails}
              onAdd={addStep}
            />
          </PipelineEditor>
        </aside>
      </div>
    </div>
  );
};

export default DarkroomTool;
