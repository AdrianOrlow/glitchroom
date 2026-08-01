import { BLOCK_SIZE } from "@/constants/jpeg";
import type {
  DecodedScan,
  HuffmanDecodeTable,
  JpegStructure,
} from "@/types/jpeg";
import { forEachScanBlock } from "./forEachScanBlock";
import { buildDecodeTable } from "./huffman/buildHuffmanTables";
import { extendCoefficient } from "./huffman/coefficientBits";
import { type BitReader, createBitReader } from "./huffman/createBitReader";
import type { JpegHeaders } from "./parseJpegHeaders";

const ZERO_RUN_LENGTH_SYMBOL = 0xf0;

const decodeBlock = (
  reader: BitReader,
  dcTable: HuffmanDecodeTable,
  acTable: HuffmanDecodeTable,
  output: Int16Array,
  offset: number,
  predictor: number,
): number => {
  const dcCategory = reader.decodeHuffman(dcTable);
  const difference =
    dcCategory === 0
      ? 0
      : extendCoefficient(reader.readBits(dcCategory), dcCategory);
  const dc = predictor + difference;

  output[offset] = dc;

  let index = 1;

  while (index < BLOCK_SIZE) {
    const symbol = reader.decodeHuffman(acTable);
    const size = symbol & 0x0f;
    const run = symbol >> 4;

    if (size === 0) {
      if (symbol !== ZERO_RUN_LENGTH_SYMBOL) {
        break;
      }

      index += 16;
      continue;
    }

    index += run;

    if (index >= BLOCK_SIZE) {
      break;
    }

    output[offset + index] = extendCoefficient(reader.readBits(size), size);
    index += 1;
  }

  return dc;
};

export const decodeScan = (
  bytes: Uint8Array,
  structure: JpegStructure,
  headers: JpegHeaders,
): DecodedScan => {
  const { frame, scanSelectors, restartInterval } = headers;

  const dcTables = headers.dcTableSpecs.map((spec) =>
    spec === undefined ? undefined : buildDecodeTable(spec),
  );
  const acTables = headers.acTableSpecs.map((spec) =>
    spec === undefined ? undefined : buildDecodeTable(spec),
  );

  const coefficients = frame.components.map(
    (component) =>
      new Int16Array(
        component.blocksPerLine * component.blocksPerColumn * BLOCK_SIZE,
      ),
  );

  const reader = createBitReader(
    bytes,
    structure.scan.start,
    structure.scan.end,
  );
  const predictors = new Int32Array(frame.components.length);

  forEachScanBlock(frame, scanSelectors, restartInterval, {
    onRestart: () => {
      reader.consumeRestartMarker();
      predictors.fill(0);
    },

    onBlock: (selector, componentIndex, offset) => {
      const dcTable = dcTables[selector.dcTableId];
      const acTable = acTables[selector.acTableId];

      if (dcTable === undefined || acTable === undefined) {
        throw new Error(
          `Malformed JPEG: the scan uses Huffman tables (DC ${selector.dcTableId}, AC ${selector.acTableId}) that the file never defines.`,
        );
      }

      predictors[componentIndex] = decodeBlock(
        reader,
        dcTable,
        acTable,
        coefficients[componentIndex],
        offset,
        predictors[componentIndex],
      );
    },
  });

  return { frame, coefficients, restartInterval };
};
