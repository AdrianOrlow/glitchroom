import { MARKER_PREFIX } from "@/constants/jpeg";
import type { HuffmanEncodeTable } from "@/types/jpeg";

const INITIAL_CAPACITY = 1 << 16;
const STUFFED_BYTE = 0x00;

export class MissingHuffmanSymbolError extends Error {
  readonly symbol: number;

  constructor(symbol: number) {
    super(`The Huffman table has no code for symbol 0x${symbol.toString(16)}.`);

    this.name = "MissingHuffmanSymbolError";
    this.symbol = symbol;
  }
}

export interface BitWriter {
  writeBits: (value: number, length: number) => void;
  writeSymbol: (table: HuffmanEncodeTable, symbol: number) => void;
  padToByte: () => void;
  writeMarker: (marker: number) => void;
  finish: () => Uint8Array;
}

export const createBitWriter = (): BitWriter => {
  let buffer = new Uint8Array(INITIAL_CAPACITY);
  let length = 0;
  let bitBuffer = 0;
  let bitCount = 0;

  const pushByte = (byte: number): void => {
    if (length === buffer.length) {
      const grown = new Uint8Array(buffer.length * 2);
      grown.set(buffer);
      buffer = grown;
    }

    buffer[length] = byte;
    length += 1;
  };

  const emitByte = (byte: number): void => {
    pushByte(byte);

    if (byte === MARKER_PREFIX) {
      pushByte(STUFFED_BYTE);
    }
  };

  const writeBit = (bit: number): void => {
    bitBuffer = (bitBuffer << 1) | bit;
    bitCount += 1;

    if (bitCount === 8) {
      emitByte(bitBuffer & 0xff);
      bitBuffer = 0;
      bitCount = 0;
    }
  };

  const writeBits = (value: number, bitLength: number): void => {
    for (let index = bitLength - 1; index >= 0; index -= 1) {
      writeBit((value >> index) & 1);
    }
  };

  const padToByte = (): void => {
    while (bitCount !== 0) {
      writeBit(1);
    }
  };

  return {
    writeBits,
    writeSymbol: (table, symbol) => {
      const codeLength = table.lengths[symbol];

      if (codeLength === 0) {
        throw new MissingHuffmanSymbolError(symbol);
      }

      writeBits(table.codes[symbol], codeLength);
    },
    padToByte,
    writeMarker: (marker) => {
      padToByte();
      pushByte(MARKER_PREFIX);
      pushByte(marker);
    },
    finish: () => {
      padToByte();

      return buffer.slice(0, length);
    },
  };
};
