import type { Preset } from "@/types/pipeline";
import { migratePreset } from "@/utils/pipeline/migratePipeline";
import { presetSchema } from "@/utils/pipeline/pipelineSchema";

export const STORED_PRESETS_KEY = "darkroom.custom-presets.v1";

const readStorage = (): Storage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

export const loadStoredPresets = (): Preset[] => {
  const storage = readStorage();

  if (storage === undefined) {
    return [];
  }

  try {
    const value: unknown = JSON.parse(
      storage.getItem(STORED_PRESETS_KEY) ?? "[]",
    );

    if (!Array.isArray(value)) {
      return [];
    }

    return value.flatMap((candidate) => {
      const parsed = presetSchema.safeParse(migratePreset(candidate));
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
};

export const storePresets = (presets: Preset[]): boolean => {
  const storage = readStorage();

  if (storage === undefined) {
    return false;
  }

  try {
    storage.setItem(STORED_PRESETS_KEY, JSON.stringify(presets));
    return true;
  } catch {
    return false;
  }
};
