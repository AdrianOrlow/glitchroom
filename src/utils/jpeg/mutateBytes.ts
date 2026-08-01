import { MARKER_PREFIX } from "@/constants/jpeg";
import type { ScanRange } from "@/types/jpeg";
import type { ParamsOfKind } from "@/types/pipeline";
import type { Rng } from "@/types/random";
import { findScanRange } from "./findScanRange";
import { resolveScanSpan } from "./resolveScanOffset";

const SAFE_SUBSTITUTE = 0xfe;

const isMutableOffset = (bytes: Uint8Array, offset: number): boolean =>
  bytes[offset] !== MARKER_PREFIX &&
  (offset === 0 || bytes[offset - 1] !== MARKER_PREFIX);

const toSafeByte = (value: number): number => {
  const masked = value & 0xff;

  return masked === MARKER_PREFIX ? SAFE_SUBSTITUTE : masked;
};

const applyMode = (
  current: number,
  replacement: number,
  params: ParamsOfKind<"jpeg.byteMutation">,
): number => {
  if (params.mode === "replace") {
    return replacement;
  }

  if (params.mode === "xor") {
    return current ^ params.amount;
  }

  return current + params.amount;
};

export interface ByteMutationResult {
  bytes: Uint8Array;
  mutated: number;
  skipped: number;
}

export const mutateBytes = (
  bytes: Uint8Array,
  params: ParamsOfKind<"jpeg.byteMutation">,
  rng: Rng,
  scanRange?: ScanRange,
): ByteMutationResult => {
  const scan = scanRange ?? findScanRange(bytes);
  const { from, to } = resolveScanSpan(
    scan,
    params.rangeStart,
    params.rangeEnd,
  );

  let mutated = 0;
  let skipped = 0;

  const mutateAt = (offset: number) => {
    const replacement = rng.nextByte();

    if (!isMutableOffset(bytes, offset)) {
      skipped += 1;
      return;
    }

    bytes[offset] = toSafeByte(applyMode(bytes[offset], replacement, params));
    mutated += 1;
  };

  if (params.events !== undefined) {
    const eventCount = Math.min(params.events, Math.max(0, to - from));
    const burst = params.burst ?? 1;

    for (let event = 0; event < eventCount; event += 1) {
      const cellStart = from + Math.floor(((to - from) * event) / eventCount);
      const cellEnd =
        from + Math.floor(((to - from) * (event + 1)) / eventCount);
      const anchor =
        cellStart +
        Math.floor(rng.nextFloat() * Math.max(1, cellEnd - cellStart));

      for (let hit = 0; hit < burst && anchor + hit < cellEnd; hit += 1) {
        mutateAt(anchor + hit);
      }
    }

    return { bytes, mutated, skipped };
  }

  for (let offset = from; offset < to; offset += 1) {
    if (rng.nextFloat() >= (params.density ?? 0)) {
      continue;
    }

    mutateAt(offset);
  }

  return { bytes, mutated, skipped };
};
