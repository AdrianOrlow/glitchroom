import { createRng } from "@/utils/random/createRng";
import { buildDecodeTable, buildEncodeTable } from "./buildHuffmanTables";
import { buildOptimizedTable } from "./buildOptimizedTable";

const fromCounts = (entries: Record<number, number>): Uint32Array => {
  const frequencies = new Uint32Array(256);

  for (const [symbol, count] of Object.entries(entries)) {
    frequencies[Number(symbol)] = count;
  }

  return frequencies;
};

const totalCodes = (counts: Uint8Array): number =>
  counts.reduce((sum, count) => sum + count, 0);

const kraftBudget = (counts: Uint8Array): number =>
  counts.reduce((sum, count, index) => sum + count / 2 ** (index + 1), 0);

describe("buildOptimizedTable", () => {
  describe("when a table is built from frequencies", () => {
    it("declares as many codes as it has symbols", () => {
      const table = buildOptimizedTable(
        fromCounts({ 0: 100, 1: 50, 2: 25, 3: 1 }),
      );

      expect(totalCodes(table.counts)).toBe(table.symbols.length);
    });

    it("includes every symbol that occurred, and no others", () => {
      const table = buildOptimizedTable(
        fromCounts({ 0: 100, 5: 50, 200: 25, 255: 1 }),
      );

      expect([...table.symbols].sort((a, b) => a - b)).toEqual([
        0, 5, 200, 255,
      ]);
    });

    it("gives the most frequent symbol a code no longer than the rarest", () => {
      const table = buildOptimizedTable(
        fromCounts({ 7: 1000, 8: 500, 9: 2, 10: 1 }),
      );
      const encode = buildEncodeTable(table);

      expect(encode.lengths[7]).toBeLessThanOrEqual(encode.lengths[10]);
    });

    it("never exceeds 16 bits, even with a pathological distribution", () => {
      const frequencies = new Uint32Array(256);
      let previous = 1;
      let current = 1;

      for (let symbol = 0; symbol < 45; symbol += 1) {
        frequencies[symbol] = current;
        [previous, current] = [current, previous + current];
      }

      const table = buildOptimizedTable(frequencies);

      expect(table.counts).toHaveLength(16);
      expect(totalCodes(table.counts)).toBe(table.symbols.length);
      expect(table.symbols).toHaveLength(45);
      expect(kraftBudget(table.counts)).toBeLessThanOrEqual(1);
    });

    it("leaves the all-ones code unused", () => {
      const table = buildOptimizedTable(
        fromCounts({ 0: 5, 1: 4, 2: 3, 3: 2, 4: 1 }),
      );

      expect(kraftBudget(table.counts)).toBeLessThan(1);
    });
  });

  describe("when a single symbol occurs", () => {
    it("still produces a usable table", () => {
      const table = buildOptimizedTable(fromCounts({ 42: 9 }));

      expect([...table.symbols]).toEqual([42]);
      expect(totalCodes(table.counts)).toBe(1);
    });
  });

  describe("when the table round-trips through the coders", () => {
    it("decodes back to the symbol it encoded", () => {
      const rng = createRng("optimized-table");
      const frequencies = new Uint32Array(256);

      for (let symbol = 0; symbol < 256; symbol += 1) {
        frequencies[symbol] = rng.nextInt(0, 500);
      }

      const spec = buildOptimizedTable(frequencies);
      const encode = buildEncodeTable(spec);
      const decode = buildDecodeTable(spec);

      for (const symbol of spec.symbols) {
        const length = encode.lengths[symbol];
        const code = encode.codes[symbol];

        expect(length).toBeGreaterThan(0);

        let prefix = 0;
        let resolved = -1;

        for (let bit = length - 1; bit >= 0; bit -= 1) {
          prefix = (prefix << 1) | ((code >> bit) & 1);
          const codeLength = length - bit;

          if (
            decode.maxCode[codeLength] >= 0 &&
            prefix <= decode.maxCode[codeLength]
          ) {
            resolved =
              decode.symbols[
                decode.valPtr[codeLength] + prefix - decode.minCode[codeLength]
              ];
            break;
          }
        }

        expect(resolved).toBe(symbol);
      }
    });
  });
});
