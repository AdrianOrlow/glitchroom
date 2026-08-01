export const magnitudeCategory = (value: number): number => {
  let magnitude = Math.abs(value);
  let category = 0;

  while (magnitude > 0) {
    magnitude >>= 1;
    category += 1;
  }

  return category;
};

export const toCoefficientBits = (value: number, category: number): number =>
  value < 0 ? value + (1 << category) - 1 : value;

export const extendCoefficient = (bits: number, category: number): number =>
  category === 0
    ? 0
    : bits < 1 << (category - 1)
      ? bits - (1 << category) + 1
      : bits;
