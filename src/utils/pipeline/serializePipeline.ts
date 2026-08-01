import type { Pipeline } from "@/types/pipeline";
import { migratePipeline } from "./migratePipeline";
import { pipelineSchema } from "./pipelineSchema";

const COMPRESSION_FORMAT = "deflate-raw";
const BASE64_CHUNK = 0x80_00;

const toBase64Url = (bytes: Uint8Array): string => {
  let binary = "";

  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + BASE64_CHUNK),
    );
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
};

const fromBase64Url = (value: string): Uint8Array<ArrayBuffer> => {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded);

  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
};

const transform = async (
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array> => {
  const source = new ReadableStream<BufferSource>({
    start: (controller) => {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  const response = new Response(source.pipeThrough(stream));

  return new Uint8Array(await response.arrayBuffer());
};

export const encodePipelineToHash = async (
  pipeline: Pipeline,
): Promise<string> => {
  const json = new TextEncoder().encode(JSON.stringify(pipeline));
  const compressed = await transform(
    json,
    new CompressionStream(COMPRESSION_FORMAT),
  );

  return toBase64Url(compressed);
};

export const decodePipelineFromHash = async (
  hash: string,
): Promise<Pipeline | undefined> => {
  const encoded = hash.startsWith("#") ? hash.slice(1) : hash;

  if (encoded.length === 0) {
    return undefined;
  }

  try {
    const decompressed = await transform(
      fromBase64Url(encoded),
      new DecompressionStream(COMPRESSION_FORMAT),
    );
    const parsed = pipelineSchema.safeParse(
      migratePipeline(JSON.parse(new TextDecoder().decode(decompressed))),
    );

    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
};
