import type {
  HuffmanDecodeTable,
  HuffmanEncodeTable,
  HuffmanTableSpec,
} from "@/types/jpeg";

const MAX_CODE_LENGTH = 16;

const forEachCanonicalCode = (
  spec: HuffmanTableSpec,
  visit: (length: number, code: number, symbolIndex: number) => void,
): void => {
  let code = 0;
  let symbolIndex = 0;

  for (let length = 1; length <= MAX_CODE_LENGTH; length += 1) {
    const count = spec.counts[length - 1];

    for (let index = 0; index < count; index += 1) {
      visit(length, code, symbolIndex);
      code += 1;
      symbolIndex += 1;
    }

    code <<= 1;
  }
};

export const buildDecodeTable = (
  spec: HuffmanTableSpec,
): HuffmanDecodeTable => {
  const minCode = new Int32Array(MAX_CODE_LENGTH + 1);
  const maxCode = new Int32Array(MAX_CODE_LENGTH + 1).fill(-1);
  const valPtr = new Int32Array(MAX_CODE_LENGTH + 1);

  let code = 0;
  let symbolIndex = 0;

  for (let length = 1; length <= MAX_CODE_LENGTH; length += 1) {
    const count = spec.counts[length - 1];

    if (count > 0) {
      valPtr[length] = symbolIndex;
      minCode[length] = code;
      code += count;
      symbolIndex += count;
      maxCode[length] = code - 1;
    }

    code <<= 1;
  }

  return { minCode, maxCode, valPtr, symbols: spec.symbols };
};

export const buildEncodeTable = (
  spec: HuffmanTableSpec,
): HuffmanEncodeTable => {
  const codes = new Int32Array(256).fill(-1);
  const lengths = new Uint8Array(256);

  forEachCanonicalCode(spec, (length, code, symbolIndex) => {
    const symbol = spec.symbols[symbolIndex];
    codes[symbol] = code;
    lengths[symbol] = length;
  });

  return { codes, lengths };
};
