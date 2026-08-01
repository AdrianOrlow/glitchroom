import type { SelectOption } from "@/components/shared/Select/Select";
import type { ByteMutationMode } from "@/types/pipeline";

export const BYTE_MUTATION_MODES: readonly SelectOption<ByteMutationMode>[] = [
  { value: "replace", label: "Replace - random byte" },
  { value: "xor", label: "XOR - flip chosen bits" },
  { value: "shift", label: "Shift - offset the value" },
];

export const AXIS_OPTIONS: readonly SelectOption<"x" | "y">[] = [
  { value: "x", label: "X - horizontal" },
  { value: "y", label: "Y - vertical" },
];

export const CHANNEL_PERMUTATIONS: readonly SelectOption<string>[] = [
  { value: "0,1,2,3", label: "Identity - R G1 G2 B" },
  { value: "0,2,1,3", label: "Greens swapped - R G2 G1 B" },
  { value: "3,1,2,0", label: "Red and blue swapped - B G1 G2 R" },
  { value: "1,0,3,2", label: "Rotate within rows - G1 R B G2" },
  { value: "3,2,1,0", label: "Full reversal - B G2 G1 R" },
];

export const MAX_BANDS_PER_ROW = 128;
