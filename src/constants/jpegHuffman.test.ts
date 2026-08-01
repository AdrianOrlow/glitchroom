import {
  STANDARD_AC_CHROMINANCE,
  STANDARD_AC_LUMINANCE,
  STANDARD_DC_CHROMINANCE,
  STANDARD_DC_LUMINANCE,
} from "./jpegHuffman";

const ALL = [
  ["DC luminance", STANDARD_DC_LUMINANCE],
  ["DC chrominance", STANDARD_DC_CHROMINANCE],
  ["AC luminance", STANDARD_AC_LUMINANCE],
  ["AC chrominance", STANDARD_AC_CHROMINANCE],
] as const;

const DC_TABLES = [
  ["DC luminance", STANDARD_DC_LUMINANCE],
  ["DC chrominance", STANDARD_DC_CHROMINANCE],
] as const;

const AC_TABLES = [
  ["AC luminance", STANDARD_AC_LUMINANCE],
  ["AC chrominance", STANDARD_AC_CHROMINANCE],
] as const;

describe("the Annex K reference Huffman tables", () => {
  describe("when a table is inspected", () => {
    it.each(ALL)("%s declares one count per code length", (_, table) => {
      expect(table.counts).toHaveLength(16);
    });

    it.each(ALL)("%s has as many symbols as it declares", (_, table) => {
      const declared = table.counts.reduce((sum, count) => sum + count, 0);

      expect(table.symbols).toHaveLength(declared);
    });

    it.each(ALL)("%s lists every symbol only once", (_, table) => {
      expect(new Set(table.symbols).size).toBe(table.symbols.length);
    });

    it.each(ALL)("%s does not over-subscribe the code space", (_, table) => {
      let budget = 0;

      for (const [index, count] of table.counts.entries()) {
        budget += count / 2 ** (index + 1);
      }

      expect(budget).toBeLessThan(1);
    });
  });

  describe("when a DC table is used for a re-encode", () => {
    it.each(DC_TABLES)("%s covers every magnitude category", (_, table) => {
      const symbols = new Set(table.symbols);

      for (let category = 0; category <= 11; category += 1) {
        expect(symbols.has(category), `category ${category}`).toBe(true);
      }
    });
  });

  describe("when an AC table is used for a re-encode", () => {
    it.each(
      AC_TABLES,
    )("%s covers every run and size a baseline scan can emit", (_, table) => {
      const symbols = new Set(table.symbols);

      expect(symbols.has(0x00), "end of block").toBe(true);
      expect(symbols.has(0xf0), "zero run length").toBe(true);

      for (let run = 0; run <= 15; run += 1) {
        for (let size = 1; size <= 10; size += 1) {
          const symbol = (run << 4) | size;

          expect(
            symbols.has(symbol),
            `run ${run}, size ${size} (0x${symbol.toString(16)})`,
          ).toBe(true);
        }
      }
    });

    it.each(AC_TABLES)("%s holds exactly 162 symbols", (_, table) => {
      expect(table.symbols).toHaveLength(162);
    });
  });
});
