import type { DecodedScan, ScanCodingSpec } from "@/types/jpeg";
import { emitBlockSymbols } from "./emitBlockSymbols";
import { forEachScanBlock } from "./forEachScanBlock";

const SYMBOL_SPACE = 256;

export interface ScanHistogram {
  dc: Uint32Array[];
  ac: Uint32Array[];
}

export const collectSymbolHistogram = (
  decoded: DecodedScan,
  coding: ScanCodingSpec,
  restartIntervalMcu: number,
): ScanHistogram => {
  const dc: Uint32Array[] = [];
  const ac: Uint32Array[] = [];

  const counterFor = (table: Uint32Array[], id: number): Uint32Array => {
    table[id] ??= new Uint32Array(SYMBOL_SPACE);

    return table[id];
  };

  const predictors = new Int32Array(decoded.frame.components.length);

  let dcCounts = counterFor(dc, 0);
  let acCounts = counterFor(ac, 0);

  const sink = {
    dc: (symbol: number) => {
      dcCounts[symbol] += 1;
    },
    ac: (symbol: number) => {
      acCounts[symbol] += 1;
    },
  };

  forEachScanBlock(decoded.frame, coding.scanSelectors, restartIntervalMcu, {
    onRestart: () => predictors.fill(0),

    onBlock: (selector, componentIndex, offset) => {
      dcCounts = counterFor(dc, selector.dcTableId);
      acCounts = counterFor(ac, selector.acTableId);

      predictors[componentIndex] = emitBlockSymbols(
        decoded.coefficients[componentIndex],
        offset,
        predictors[componentIndex],
        sink,
      );
    },
  });

  return { dc, ac };
};

export const coversHistogram = (
  counts: Uint32Array,
  symbols: Uint8Array,
): boolean => {
  const available = new Set(symbols);

  for (const [symbol, count] of counts.entries()) {
    if (count > 0 && !available.has(symbol)) {
      return false;
    }
  }

  return true;
};
