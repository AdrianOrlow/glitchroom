import type { ScanRange } from "@/types/jpeg";

export const resolveScanOffset = (scan: ScanRange, percent: number): number => {
  const length = scan.end - scan.start;
  const clamped = Math.min(Math.max(percent, 0), 100);

  return scan.start + Math.floor((length * clamped) / 100);
};

export const resolveScanSpan = (
  scan: ScanRange,
  firstPercent: number,
  secondPercent: number,
): { from: number; to: number } => {
  const first = resolveScanOffset(scan, firstPercent);
  const second = resolveScanOffset(scan, secondPercent);

  return {
    from: Math.min(first, second),
    to: Math.max(first, second),
  };
};
