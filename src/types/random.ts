export interface Rng {
  nextUint32: () => number;
  nextFloat: () => number;
  nextByte: () => number;
  nextInt: (minInclusive: number, maxExclusive: number) => number;
  fork: (label: string) => Rng;
}
