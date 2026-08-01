import { isRestartMarker, MARKER_PREFIX } from "@/constants/jpeg";
import type { HuffmanDecodeTable } from "@/types/jpeg";

const STUFFED_BYTE = 0x00;
const MAX_CODE_LENGTH = 16;

export interface BitReader {
  readBit: () => number;
  readBits: (count: number) => number;
  decodeHuffman: (table: HuffmanDecodeTable) => number;
  alignToByte: () => void;
  consumeRestartMarker: () => boolean;
  position: () => number;
}

export const createBitReader = (
  bytes: Uint8Array,
  start: number,
  end: number,
): BitReader => {
  let position = start;
  let bitBuffer = 0;
  let bitCount = 0;

  const nextDataByte = (): number => {
    if (position >= end) {
      return -1;
    }

    const byte = bytes[position];

    if (byte !== MARKER_PREFIX) {
      position += 1;
      return byte;
    }

    if (position + 1 < end && bytes[position + 1] === STUFFED_BYTE) {
      position += 2;
      return MARKER_PREFIX;
    }

    return -1;
  };

  const readBit = (): number => {
    if (bitCount === 0) {
      const byte = nextDataByte();

      if (byte < 0) {
        return 0;
      }

      bitBuffer = byte;
      bitCount = 8;
    }

    bitCount -= 1;

    return (bitBuffer >> bitCount) & 1;
  };

  const readBits = (count: number): number => {
    let value = 0;

    for (let index = 0; index < count; index += 1) {
      value = (value << 1) | readBit();
    }

    return value;
  };

  const decodeHuffman = (table: HuffmanDecodeTable): number => {
    let code = 0;

    for (let length = 1; length <= MAX_CODE_LENGTH; length += 1) {
      code = (code << 1) | readBit();

      if (table.maxCode[length] >= 0 && code <= table.maxCode[length]) {
        return table.symbols[
          table.valPtr[length] + code - table.minCode[length]
        ];
      }
    }

    throw new Error(
      `Corrupt entropy stream: no Huffman code matches at byte ${position}.`,
    );
  };

  return {
    readBit,
    readBits,
    decodeHuffman,
    alignToByte: () => {
      bitCount = 0;
    },
    consumeRestartMarker: () => {
      bitCount = 0;

      if (
        position + 1 < end &&
        bytes[position] === MARKER_PREFIX &&
        isRestartMarker(bytes[position + 1])
      ) {
        position += 2;
        return true;
      }

      return false;
    },
    position: () => position,
  };
};
