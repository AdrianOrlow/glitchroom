import { BLOCK_SIZE } from "@/constants/jpeg";
import {
  magnitudeCategory,
  toCoefficientBits,
} from "./huffman/coefficientBits";

const END_OF_BLOCK_SYMBOL = 0x00;
const ZERO_RUN_LENGTH_SYMBOL = 0xf0;

export interface SymbolSink {
  dc: (symbol: number, bits: number, bitLength: number) => void;
  ac: (symbol: number, bits: number, bitLength: number) => void;
}

export const emitBlockSymbols = (
  coefficients: Int16Array,
  offset: number,
  predictor: number,
  sink: SymbolSink,
): number => {
  const dc = coefficients[offset];
  const difference = dc - predictor;
  const dcCategory = magnitudeCategory(difference);

  sink.dc(dcCategory, toCoefficientBits(difference, dcCategory), dcCategory);

  let runLength = 0;

  for (let index = 1; index < BLOCK_SIZE; index += 1) {
    const value = coefficients[offset + index];

    if (value === 0) {
      runLength += 1;
      continue;
    }

    while (runLength >= 16) {
      sink.ac(ZERO_RUN_LENGTH_SYMBOL, 0, 0);
      runLength -= 16;
    }

    const size = magnitudeCategory(value);

    sink.ac((runLength << 4) | size, toCoefficientBits(value, size), size);
    runLength = 0;
  }

  if (runLength > 0) {
    sink.ac(END_OF_BLOCK_SYMBOL, 0, 0);
  }

  return dc;
};
