import type { Preset } from "@/types/pipeline";
import { migratePreset } from "@/utils/pipeline/migratePipeline";
import {
  presetIndexSchema,
  presetSchema,
} from "@/utils/pipeline/pipelineSchema";

const PRESET_DIRECTORY = "/presets";

const fetchJson = async (url: string): Promise<unknown> => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Could not load ${url}: ${response.status}.`);
  }

  return response.json();
};

export const loadPresets = async (): Promise<Preset[]> => {
  const index = presetIndexSchema.safeParse(
    await fetchJson(`${PRESET_DIRECTORY}/index.json`),
  );

  if (!index.success) {
    throw new Error("The preset manifest does not match the expected shape.");
  }

  const loaded = await Promise.all(
    index.data.presets.map(async (fileName) => {
      try {
        const parsed = presetSchema.safeParse(
          migratePreset(await fetchJson(`${PRESET_DIRECTORY}/${fileName}`)),
        );

        return parsed.success ? parsed.data : undefined;
      } catch {
        return undefined;
      }
    }),
  );

  return loaded.filter((preset) => preset !== undefined);
};

export const parsePreset = (json: string): Preset | undefined => {
  try {
    const parsed = presetSchema.safeParse(migratePreset(JSON.parse(json)));

    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};

export const serialisePreset = (preset: Preset): string =>
  `${JSON.stringify(preset, undefined, 2)}\n`;
