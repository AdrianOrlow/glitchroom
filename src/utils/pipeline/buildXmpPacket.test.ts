import type { Pipeline } from "@/types/pipeline";
import { buildSidecar, buildXmpPacket } from "./buildXmpPacket";

const pipeline: Pipeline = {
  version: 2,
  seed: 'seed & "quoted" <angle>',
  source: "jpeg",
  demosaic: 11,
  steps: [
    {
      id: "restart-1",
      kind: "jpeg.restart",
      enabled: true,
      params: { bandsPerRow: 8 },
    },
  ],
};

describe("buildXmpPacket", () => {
  describe("when a recipe is written to XMP", () => {
    it("wraps it in a well-formed xpacket", () => {
      const packet = buildXmpPacket(pipeline, "abc123");

      expect(packet.startsWith("<?xpacket begin=")).toBe(true);
      expect(packet.trimEnd().endsWith('<?xpacket end="w"?>')).toBe(true);
      expect(packet).toContain("x:xmpmeta");
    });

    it("carries the seed, source and recipe hash", () => {
      const packet = buildXmpPacket(pipeline, "abc123");

      expect(packet).toContain('darkroom:source="jpeg"');
      expect(packet).toContain('darkroom:demosaic="11"');
      expect(packet).toContain('darkroom:recipe="abc123"');
    });

    it("escapes characters that would break the XML", () => {
      const packet = buildXmpPacket(pipeline, "abc123");

      expect(packet).toContain(
        'darkroom:seed="seed &amp; &quot;quoted&quot; &lt;angle&gt;"',
      );
      expect(packet).not.toContain('seed="seed & "quoted"');
    });

    it("includes the readable pipeline JSON", () => {
      const packet = buildXmpPacket(pipeline, "abc123");

      expect(packet).toContain("darkroom:pipeline=");
      expect(packet).toContain("jpeg.restart");
    });

    it("drops the readable JSON when the recipe is enormous", () => {
      const huge: Pipeline = {
        ...pipeline,
        steps: Array.from({ length: 4000 }, (_, index) => ({
          id: `restart-${index}`,
          kind: "jpeg.restart" as const,
          enabled: true,
          params: { bandsPerRow: index % 64 },
        })),
      };

      const packet = buildXmpPacket(huge, "abc123");

      expect(packet).not.toContain("darkroom:pipeline=");
      expect(packet).toContain('darkroom:recipe="abc123"');
    });
  });

  describe("when the same recipe is written twice", () => {
    it("produces an identical packet, with no timestamp to drift", () => {
      expect(buildXmpPacket(pipeline, "abc123")).toBe(
        buildXmpPacket(pipeline, "abc123"),
      );
    });
  });
});

describe("buildSidecar", () => {
  describe("when a sidecar is written", () => {
    it("is valid JSON holding the pipeline and the recipe URL", () => {
      const sidecar = buildSidecar(pipeline, "https://example.invalid/#abc123");
      const parsed = JSON.parse(sidecar);

      expect(parsed.pipeline).toEqual(pipeline);
      expect(parsed.recipeUrl).toBe("https://example.invalid/#abc123");
      expect(parsed.version).toBe(2);
    });

    it("ends with a newline", () => {
      expect(buildSidecar(pipeline, "url").endsWith("\n")).toBe(true);
    });
  });
});
