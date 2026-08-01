import type { ScanRange } from "@/types/jpeg";
import { scanSegments } from "./scanSegments";

export const findScanRange = (bytes: Uint8Array): ScanRange =>
  scanSegments(bytes).scan;
