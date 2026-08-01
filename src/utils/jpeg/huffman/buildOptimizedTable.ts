import type { HuffmanTableSpec } from "@/types/jpeg";

const SYMBOL_SPACE = 256;
const RESERVED = SYMBOL_SPACE;
const MAX_CODE_LENGTH = 16;
const WORKING_LENGTH = 64;

export const buildOptimizedTable = (
  frequencies: Uint32Array,
): HuffmanTableSpec => {
  const freq = new Float64Array(SYMBOL_SPACE + 1);
  const codeSize = new Int32Array(SYMBOL_SPACE + 1);
  const others = new Int32Array(SYMBOL_SPACE + 1).fill(-1);

  for (const [symbol, count] of frequencies.entries()) {
    freq[symbol] = count;
  }

  freq[RESERVED] = 1;

  for (;;) {
    let first = -1;
    let firstFreq = Number.POSITIVE_INFINITY;
    let second = -1;
    let secondFreq = Number.POSITIVE_INFINITY;

    for (let index = 0; index <= SYMBOL_SPACE; index += 1) {
      if (freq[index] > 0 && freq[index] <= firstFreq) {
        firstFreq = freq[index];
        first = index;
      }
    }

    for (let index = 0; index <= SYMBOL_SPACE; index += 1) {
      if (index !== first && freq[index] > 0 && freq[index] <= secondFreq) {
        secondFreq = freq[index];
        second = index;
      }
    }

    if (second < 0) {
      break;
    }

    freq[first] += freq[second];
    freq[second] = 0;

    let chain = first;
    codeSize[chain] += 1;

    while (others[chain] >= 0) {
      chain = others[chain];
      codeSize[chain] += 1;
    }

    others[chain] = second;

    chain = second;
    codeSize[chain] += 1;

    while (others[chain] >= 0) {
      chain = others[chain];
      codeSize[chain] += 1;
    }
  }

  const bits = new Int32Array(WORKING_LENGTH + 1);

  for (let symbol = 0; symbol <= SYMBOL_SPACE; symbol += 1) {
    if (codeSize[symbol] > 0) {
      bits[codeSize[symbol]] += 1;
    }
  }

  for (let length = WORKING_LENGTH; length > MAX_CODE_LENGTH; length -= 1) {
    while (bits[length] > 0) {
      let donor = length - 2;

      while (bits[donor] === 0) {
        donor -= 1;
      }

      bits[length] -= 2;
      bits[length - 1] += 1;
      bits[donor + 1] += 2;
      bits[donor] -= 1;
    }
  }

  let longest = MAX_CODE_LENGTH;

  while (longest > 0 && bits[longest] === 0) {
    longest -= 1;
  }

  bits[longest] -= 1;

  const counts = new Uint8Array(MAX_CODE_LENGTH);

  for (let length = 1; length <= MAX_CODE_LENGTH; length += 1) {
    counts[length - 1] = bits[length];
  }

  const symbols: number[] = [];

  for (let length = 1; length <= WORKING_LENGTH; length += 1) {
    for (let symbol = 0; symbol < SYMBOL_SPACE; symbol += 1) {
      if (codeSize[symbol] === length) {
        symbols.push(symbol);
      }
    }
  }

  return { counts, symbols: Uint8Array.from(symbols) };
};
