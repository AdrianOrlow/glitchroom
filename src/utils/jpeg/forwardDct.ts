import { BLOCK_EDGE, BLOCK_SIZE } from "@/constants/jpeg";

const COSINES = (() => {
  const table = new Float64Array(BLOCK_SIZE);

  for (let position = 0; position < BLOCK_EDGE; position += 1) {
    for (let frequency = 0; frequency < BLOCK_EDGE; frequency += 1) {
      table[position * BLOCK_EDGE + frequency] = Math.cos(
        ((2 * position + 1) * frequency * Math.PI) / 16,
      );
    }
  }

  return table;
})();

const SCALES = (() => {
  const table = new Float64Array(BLOCK_EDGE);

  table[0] = Math.SQRT1_2;

  for (let frequency = 1; frequency < BLOCK_EDGE; frequency += 1) {
    table[frequency] = 1;
  }

  return table;
})();

export const forwardDct = (
  samples: Float64Array,
  output: Float64Array,
): void => {
  const rows = new Float64Array(BLOCK_SIZE);

  for (let row = 0; row < BLOCK_EDGE; row += 1) {
    for (let frequency = 0; frequency < BLOCK_EDGE; frequency += 1) {
      let sum = 0;

      for (let column = 0; column < BLOCK_EDGE; column += 1) {
        sum +=
          samples[row * BLOCK_EDGE + column] *
          COSINES[column * BLOCK_EDGE + frequency];
      }

      rows[row * BLOCK_EDGE + frequency] = sum;
    }
  }

  for (let horizontal = 0; horizontal < BLOCK_EDGE; horizontal += 1) {
    for (let vertical = 0; vertical < BLOCK_EDGE; vertical += 1) {
      let sum = 0;

      for (let row = 0; row < BLOCK_EDGE; row += 1) {
        sum +=
          rows[row * BLOCK_EDGE + horizontal] *
          COSINES[row * BLOCK_EDGE + vertical];
      }

      output[vertical * BLOCK_EDGE + horizontal] =
        0.25 * SCALES[horizontal] * SCALES[vertical] * sum;
    }
  }
};

export const scaleQuantTable = (
  base: readonly number[],
  quality: number,
): Uint8Array => {
  const clamped = Math.min(Math.max(quality, 1), 100);
  const scale = clamped < 50 ? 5000 / clamped : 200 - clamped * 2;

  return Uint8Array.from(base, (value) =>
    Math.min(Math.max(Math.floor((value * scale + 50) / 100), 1), 255),
  );
};
