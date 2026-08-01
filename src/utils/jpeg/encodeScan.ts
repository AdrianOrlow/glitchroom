import { JPEG_MARKER } from "@/constants/jpeg";
import type { DecodedScan, ScanCodingSpec } from "@/types/jpeg";
import { emitBlockSymbols } from "./emitBlockSymbols";
import { forEachScanBlock } from "./forEachScanBlock";
import { buildEncodeTable } from "./huffman/buildHuffmanTables";
import { createBitWriter } from "./huffman/createBitWriter";

const RESTART_MARKER_CYCLE = 8;

export const encodeScan = (
  decoded: DecodedScan,
  coding: ScanCodingSpec,
  restartIntervalMcu: number,
): Uint8Array => {
  const { frame, coefficients } = decoded;

  const dcTables = coding.dcTableSpecs.map((spec) =>
    spec === undefined ? undefined : buildEncodeTable(spec),
  );
  const acTables = coding.acTableSpecs.map((spec) =>
    spec === undefined ? undefined : buildEncodeTable(spec),
  );

  const writer = createBitWriter();
  const predictors = new Int32Array(frame.components.length);

  let dcTable = dcTables[0];
  let acTable = acTables[0];

  const sink = {
    dc: (symbol: number, bits: number, bitLength: number) => {
      writer.writeSymbol(dcTable!, symbol);

      if (bitLength > 0) {
        writer.writeBits(bits, bitLength);
      }
    },
    ac: (symbol: number, bits: number, bitLength: number) => {
      writer.writeSymbol(acTable!, symbol);

      if (bitLength > 0) {
        writer.writeBits(bits, bitLength);
      }
    },
  };

  forEachScanBlock(frame, coding.scanSelectors, restartIntervalMcu, {
    onRestart: (restartIndex) => {
      writer.writeMarker(
        JPEG_MARKER.RST0 + (restartIndex % RESTART_MARKER_CYCLE),
      );
      predictors.fill(0);
    },

    onBlock: (selector, componentIndex, offset) => {
      dcTable = dcTables[selector.dcTableId];
      acTable = acTables[selector.acTableId];

      if (dcTable === undefined || acTable === undefined) {
        throw new Error(
          `Cannot re-encode: Huffman tables (DC ${selector.dcTableId}, AC ${selector.acTableId}) are missing.`,
        );
      }

      predictors[componentIndex] = emitBlockSymbols(
        coefficients[componentIndex],
        offset,
        predictors[componentIndex],
        sink,
      );
    },
  });

  return writer.finish();
};
