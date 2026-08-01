import type { Pipeline } from "@/types/pipeline";

export const DARKROOM_NAMESPACE = "https://darkroom.invalid/ns/1.0/";

const MAX_READABLE_JSON_BYTES = 60_000;

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export const buildXmpPacket = (
  pipeline: Pipeline,
  recipeHash: string,
): string => {
  const json = JSON.stringify(pipeline);
  const readable =
    new TextEncoder().encode(json).length <= MAX_READABLE_JSON_BYTES
      ? json
      : "";

  const attributes = [
    `darkroom:version="${pipeline.version}"`,
    `darkroom:seed="${escapeXml(pipeline.seed)}"`,
    `darkroom:source="${escapeXml(pipeline.source)}"`,
    `darkroom:demosaic="${pipeline.demosaic}"`,
    `darkroom:recipe="${escapeXml(recipeHash)}"`,
    readable === "" ? "" : `darkroom:pipeline="${escapeXml(readable)}"`,
  ].filter((attribute) => attribute !== "");

  return [
    '<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    ' <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '  <rdf:Description rdf:about=""',
    `   xmlns:darkroom="${DARKROOM_NAMESPACE}"`,
    ...attributes.map((attribute) => `   ${attribute}`),
    "  />",
    " </rdf:RDF>",
    "</x:xmpmeta>",
    '<?xpacket end="w"?>',
  ].join("\n");
};

export const buildSidecar = (pipeline: Pipeline, recipeUrl: string): string =>
  `${JSON.stringify({ version: pipeline.version, recipeUrl, pipeline }, undefined, 2)}\n`;
