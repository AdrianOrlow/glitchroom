import { BLOCK_EDGE } from "@/constants/jpeg";
import type { JpegFrame } from "@/types/jpeg";

export const REFERENCE_WIDTH = 6000;

export const resolveRestartIntervalMcu = (
  mcusPerLine: number,
  totalMcus: number,
  bandsPerRow: number,
): number => {
  if (bandsPerRow <= 0) {
    return 0;
  }

  return Math.min(
    Math.max(Math.round(mcusPerLine / bandsPerRow), 1),
    Math.max(totalMcus, 1),
  );
};

export const resolveRestartIntervalForFrame = (
  frame: JpegFrame,
  bandsPerRow: number,
): number =>
  resolveRestartIntervalMcu(frame.mcusPerLine, frame.totalMcus, bandsPerRow);

export const assumedMcusPerLine = (width: number): number =>
  Math.ceil(width / (BLOCK_EDGE * 2));
