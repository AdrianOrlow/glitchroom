import { isRestartMarker, MARKER_PREFIX } from "@/constants/jpeg";
import type { ScanRange } from "@/types/jpeg";

const STUFFED_BYTE = 0x00;
const DEMOTED_BYTE = 0xfe;

export const sanitizeScanBytes = (
  bytes: Uint8Array,
  scan: ScanRange,
): number => {
  let offset = scan.start;
  let demoted = 0;

  while (offset < scan.end) {
    if (bytes[offset] !== MARKER_PREFIX) {
      offset += 1;
      continue;
    }

    const next = offset + 1 < scan.end ? bytes[offset + 1] : -1;

    if (next === STUFFED_BYTE || isRestartMarker(next)) {
      offset += 2;
      continue;
    }

    bytes[offset] = DEMOTED_BYTE;
    demoted += 1;
    offset += 1;
  }

  return demoted;
};
