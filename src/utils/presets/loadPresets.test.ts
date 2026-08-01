import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Preset } from "@/types/pipeline";
import {
  presetIndexSchema,
  presetSchema,
} from "@/utils/pipeline/pipelineSchema";
import { loadPresets, parsePreset, serialisePreset } from "./loadPresets";

const PRESET_DIRECTORY = join(process.cwd(), "public", "presets");

const validPreset: Preset = {
  id: "example",
  name: "Example",
  pipeline: {
    version: 2,
    seed: "example",
    source: "jpeg",
    demosaic: 3,
    steps: [
      {
        id: "jpeg.restart-1",
        kind: "jpeg.restart",
        enabled: true,
        params: { bandsPerRow: 8 },
      },
    ],
  },
};

const respondWith = (bodies: Record<string, unknown>) =>
  vi.fn(async (url: string) => {
    const body = bodies[url];

    return body === undefined
      ? { ok: false, status: 404, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => body };
  });

describe("presets shipped in the repository", () => {
  describe("when the manifest is read", () => {
    it("matches the manifest schema", async () => {
      const raw = await readFile(join(PRESET_DIRECTORY, "index.json"), "utf8");

      expect(presetIndexSchema.safeParse(JSON.parse(raw)).success).toBe(true);
    });

    it("lists every preset file that exists, and nothing that does not", async () => {
      const raw = await readFile(join(PRESET_DIRECTORY, "index.json"), "utf8");
      const listed = presetIndexSchema.parse(JSON.parse(raw)).presets;
      const onDisk = (await readdir(PRESET_DIRECTORY)).filter(
        (name) => name !== "index.json",
      );

      expect([...listed].sort()).toEqual([...onDisk].sort());
    });
  });

  describe("when each shipped preset is parsed", () => {
    it("satisfies the preset schema", async () => {
      const raw = await readFile(join(PRESET_DIRECTORY, "index.json"), "utf8");
      const listed = presetIndexSchema.parse(JSON.parse(raw)).presets;

      for (const fileName of listed) {
        const body = await readFile(join(PRESET_DIRECTORY, fileName), "utf8");
        const parsed = presetSchema.safeParse(JSON.parse(body));

        expect(
          parsed.success,
          `${fileName}: ${parsed.success ? "" : parsed.error.message}`,
        ).toBe(true);
      }
    });

    it("gives every preset a unique id", async () => {
      const raw = await readFile(join(PRESET_DIRECTORY, "index.json"), "utf8");
      const listed = presetIndexSchema.parse(JSON.parse(raw)).presets;

      const ids = await Promise.all(
        listed.map(async (fileName) => {
          const body = await readFile(join(PRESET_DIRECTORY, fileName), "utf8");

          return presetSchema.parse(JSON.parse(body)).id;
        }),
      );

      expect(new Set(ids).size).toBe(ids.length);
    });
  });
});

describe("loadPresets", () => {
  describe("when every preset is well-formed", () => {
    it("returns them all", async () => {
      vi.stubGlobal(
        "fetch",
        respondWith({
          "/presets/index.json": { version: 1, presets: ["a.json"] },
          "/presets/a.json": validPreset,
        }),
      );

      await expect(loadPresets()).resolves.toEqual([validPreset]);
      vi.unstubAllGlobals();
    });
  });

  describe("when one preset is malformed", () => {
    it("skips it and keeps the rest", async () => {
      vi.stubGlobal(
        "fetch",
        respondWith({
          "/presets/index.json": {
            version: 1,
            presets: ["good.json", "bad.json", "missing.json"],
          },
          "/presets/good.json": validPreset,
          "/presets/bad.json": { id: "bad", name: "Bad" },
        }),
      );

      await expect(loadPresets()).resolves.toEqual([validPreset]);
      vi.unstubAllGlobals();
    });
  });

  describe("when the manifest itself is wrong", () => {
    it("fails loudly rather than silently showing nothing", async () => {
      vi.stubGlobal(
        "fetch",
        respondWith({ "/presets/index.json": { version: 99 } }),
      );

      await expect(loadPresets()).rejects.toThrow(/manifest/i);
      vi.unstubAllGlobals();
    });
  });
});

describe("parsePreset", () => {
  describe("when the user imports a valid preset file", () => {
    it("returns the preset", () => {
      expect(parsePreset(JSON.stringify(validPreset))).toEqual(validPreset);
    });
  });

  describe("when the file is not a preset", () => {
    it("returns undefined for invalid JSON", () => {
      expect(parsePreset("{ not json")).toBeUndefined();
    });

    it("returns undefined for JSON that fails the schema", () => {
      expect(parsePreset(JSON.stringify({ id: "x" }))).toBeUndefined();
    });

    it("returns undefined for a pipeline with impossible parameters", () => {
      const broken = {
        ...validPreset,
        pipeline: {
          ...validPreset.pipeline,
          steps: [
            {
              id: "jpeg.restart-1",
              kind: "jpeg.restart",
              enabled: true,
              params: { bandsPerRow: -5 },
            },
          ],
        },
      };

      expect(parsePreset(JSON.stringify(broken))).toBeUndefined();
    });
  });
});

describe("serialisePreset", () => {
  describe("when a preset is exported", () => {
    it("round-trips through parsePreset", () => {
      expect(parsePreset(serialisePreset(validPreset))).toEqual(validPreset);
    });

    it("ends with a newline", () => {
      expect(serialisePreset(validPreset).endsWith("\n")).toBe(true);
    });
  });
});
