import type { HuffmanTableSpec } from "@/types/jpeg";

const MAX_DC_CATEGORY = 11;
const MAX_AC_CATEGORY = 10;
const MAX_RUN_LENGTH = 15;

export const buildFlatTableSpec = (symbols: number[]): HuffmanTableSpec => {
  const sorted = [...symbols].sort((first, second) => first - second);
  let codeLength = 2;

  while (1 << codeLength <= sorted.length) {
    codeLength += 1;
  }

  const counts = new Uint8Array(16);
  counts[codeLength - 1] = sorted.length;

  return { counts, symbols: Uint8Array.from(sorted) };
};

export const buildDcTableSpec = (): HuffmanTableSpec =>
  buildFlatTableSpec(
    Array.from({ length: MAX_DC_CATEGORY + 1 }, (_, category) => category),
  );

export const buildAcTableSpec = (): HuffmanTableSpec => {
  const symbols: number[] = [];

  for (let run = 0; run <= MAX_RUN_LENGTH; run += 1) {
    for (let size = 0; size <= MAX_AC_CATEGORY; size += 1) {
      symbols.push((run << 4) | size);
    }
  }

  return buildFlatTableSpec(symbols);
};
