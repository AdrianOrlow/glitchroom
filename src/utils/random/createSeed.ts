const QUALITIES = [
  "amber",
  "ashen",
  "bright",
  "copper",
  "dim",
  "dusty",
  "faded",
  "flat",
  "grainy",
  "harsh",
  "hazy",
  "iron",
  "latent",
  "muted",
  "pale",
  "raw",
  "salt",
  "sharp",
  "silver",
  "slow",
  "soft",
  "still",
  "warm",
  "washed",
] as const;

const SUBJECTS = [
  "bloom",
  "burn",
  "chase",
  "curtain",
  "drift",
  "edge",
  "fog",
  "frame",
  "grain",
  "halide",
  "haze",
  "line",
  "mask",
  "pass",
  "print",
  "scan",
  "shear",
  "shift",
  "stop",
  "streak",
  "tide",
  "veil",
  "wash",
  "weave",
] as const;

const SUFFIX_RANGE = 100;

export const createSeed = (): string => {
  const draws = new Uint32Array(3);
  crypto.getRandomValues(draws);

  const quality = QUALITIES[draws[0] % QUALITIES.length];
  const subject = SUBJECTS[draws[1] % SUBJECTS.length];

  return `${quality}-${subject}-${draws[2] % SUFFIX_RANGE}`;
};
