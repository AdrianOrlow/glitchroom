import { useCallback, useEffect, useMemo, useState } from "react";
import { usePipelineStore } from "@/store/pipelineStore";
import type { Pipeline, Preset } from "@/types/pipeline";
import { downloadBytes } from "@/utils/browser/downloadBytes";
import {
  loadPresets,
  parsePreset,
  serialisePreset,
} from "@/utils/presets/loadPresets";
import { loadStoredPresets, storePresets } from "@/utils/presets/storedPresets";
import { toPresetId } from "@/utils/presets/toPresetId";

const pipelinesMatch = (left: Pipeline, right: Pipeline): boolean =>
  JSON.stringify(left) === JSON.stringify(right);

const pipelineEngine = (value: Pipeline) => value.engine ?? "jpeg";

export const usePresets = (pipeline: Pipeline) => {
  const replacePipeline = usePipelineStore((state) => state.replacePipeline);
  const restoreOriginal = usePipelineStore((state) => state.restoreOriginal);
  const [bundledPresets, setBundledPresets] = useState<Preset[]>([]);
  const [customPresets, setCustomPresets] =
    useState<Preset[]>(loadStoredPresets);
  const [selectedPreset, setSelectedPreset] = useState<Preset | undefined>();
  const [errorMessage, setErrorMessage] = useState<string | undefined>(
    undefined,
  );

  useEffect(() => {
    let cancelled = false;

    void loadPresets()
      .then((loaded) => {
        if (!cancelled) {
          setBundledPresets(loaded);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage("The bundled presets could not be loaded.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const allPresets = useMemo(
    () => [...customPresets, ...bundledPresets],
    [customPresets, bundledPresets],
  );
  const activeEngine = pipelineEngine(pipeline);
  const presets = useMemo(
    () =>
      allPresets.filter(
        (preset) => pipelineEngine(preset.pipeline) === activeEngine,
      ),
    [activeEngine, allPresets],
  );

  useEffect(() => {
    if (
      selectedPreset !== undefined &&
      pipelineEngine(selectedPreset.pipeline) !== activeEngine
    ) {
      setSelectedPreset(undefined);
    }
  }, [activeEngine, selectedPreset]);
  const isPresetModified =
    selectedPreset !== undefined &&
    !pipelinesMatch(selectedPreset.pipeline, pipeline);

  const applyPreset = useCallback(
    (preset: Preset) => {
      if (pipelineEngine(preset.pipeline) !== pipelineEngine(pipeline)) {
        setErrorMessage(
          `This preset belongs to the ${pipelineEngine(preset.pipeline)} engine. Switch engines before applying it.`,
        );
        return;
      }

      setErrorMessage(undefined);
      setSelectedPreset(preset);
      replacePipeline(preset.pipeline);
    },
    [pipeline, replacePipeline],
  );

  const deselectPreset = useCallback(() => {
    setErrorMessage(undefined);
    setSelectedPreset(undefined);
    restoreOriginal();
  }, [restoreOriginal]);

  const restoreSelectedPreset = useCallback(() => {
    if (selectedPreset === undefined) {
      return;
    }

    setErrorMessage(undefined);
    replacePipeline(selectedPreset.pipeline);
  }, [replacePipeline, selectedPreset]);

  const importPreset = useCallback(
    async (file: File) => {
      const preset = parsePreset(await file.text());

      if (preset === undefined) {
        setErrorMessage(`${file.name} is not a valid glitchroom preset.`);
        return;
      }

      if (pipelineEngine(preset.pipeline) !== pipelineEngine(pipeline)) {
        setErrorMessage(
          `${file.name} belongs to the ${pipelineEngine(preset.pipeline)} engine. Switch engines before importing it.`,
        );
        return;
      }

      setErrorMessage(undefined);
      setSelectedPreset(preset);
      replacePipeline(preset.pipeline);
    },
    [pipeline, replacePipeline],
  );

  const exportPreset = useCallback((preset: Preset) => {
    downloadBytes(
      serialisePreset(preset),
      `${preset.id}.json`,
      "application/json",
    );
  }, []);

  const savePreset = useCallback(
    (name: string) => {
      const trimmedName = name.trim();

      if (trimmedName === "") {
        setErrorMessage("Give the preset a name before saving it.");
        return;
      }

      const saved: Preset = {
        id: `custom-${toPresetId(trimmedName)}`,
        name: trimmedName,
        description: "Saved in this browser.",
        pipeline,
      };

      const next = [
        saved,
        ...customPresets.filter((preset) => preset.id !== saved.id),
      ];

      if (!storePresets(next)) {
        setErrorMessage("The preset could not be saved in this browser.");
        return;
      }

      setCustomPresets(next);
      setSelectedPreset(saved);
      setErrorMessage(undefined);
    },
    [customPresets, pipeline],
  );

  const overwriteSelectedPreset = useCallback(() => {
    if (
      selectedPreset === undefined ||
      !customPresets.some((preset) => preset.id === selectedPreset.id)
    ) {
      return;
    }

    const saved: Preset = { ...selectedPreset, pipeline };
    const next = customPresets.map((preset) =>
      preset.id === saved.id ? saved : preset,
    );

    if (!storePresets(next)) {
      setErrorMessage("The preset could not be updated in this browser.");
      return;
    }

    setCustomPresets(next);
    setSelectedPreset(saved);
    setErrorMessage(undefined);
  }, [customPresets, pipeline, selectedPreset]);

  const deletePreset = useCallback(
    (preset: Preset) => {
      const next = customPresets.filter(
        (candidate) => candidate.id !== preset.id,
      );

      if (next.length === customPresets.length) {
        return;
      }

      if (!storePresets(next)) {
        setErrorMessage("The preset could not be removed from this browser.");
        return;
      }

      setCustomPresets(next);
      setSelectedPreset((selected) =>
        selected?.id === preset.id ? undefined : selected,
      );
      setErrorMessage(undefined);
    },
    [customPresets],
  );

  return {
    presets,
    customPresetIds: customPresets
      .filter((preset) => pipelineEngine(preset.pipeline) === activeEngine)
      .map((preset) => preset.id),
    selectedPreset,
    isPresetModified,
    errorMessage,
    applyPreset,
    deselectPreset,
    restoreSelectedPreset,
    importPreset,
    exportPreset,
    savePreset,
    overwriteSelectedPreset,
    deletePreset,
  };
};
