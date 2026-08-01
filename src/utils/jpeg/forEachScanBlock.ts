import { BLOCK_SIZE } from "@/constants/jpeg";
import type { JpegFrame, ScanComponentSelector } from "@/types/jpeg";

export interface ScanBlockCallbacks {
  onRestart: (restartIndex: number) => void;
  onBlock: (
    selector: ScanComponentSelector,
    componentIndex: number,
    offset: number,
  ) => void;
}

export const forEachScanBlock = (
  frame: JpegFrame,
  scanSelectors: readonly ScanComponentSelector[],
  restartIntervalMcu: number,
  callbacks: ScanBlockCallbacks,
): void => {
  let restartIndex = 0;

  for (let mcu = 0; mcu < frame.totalMcus; mcu += 1) {
    if (restartIntervalMcu > 0 && mcu > 0 && mcu % restartIntervalMcu === 0) {
      callbacks.onRestart(restartIndex);
      restartIndex += 1;
    }

    const mcuRow = Math.floor(mcu / frame.mcusPerLine);
    const mcuColumn = mcu % frame.mcusPerLine;

    for (const selector of scanSelectors) {
      const component = frame.components[selector.componentIndex];

      for (let row = 0; row < component.verticalSampling; row += 1) {
        for (
          let column = 0;
          column < component.horizontalSampling;
          column += 1
        ) {
          const blockRow = mcuRow * component.verticalSampling + row;
          const blockColumn = mcuColumn * component.horizontalSampling + column;

          callbacks.onBlock(
            selector,
            selector.componentIndex,
            (blockRow * component.blocksPerLine + blockColumn) * BLOCK_SIZE,
          );
        }
      }
    }
  }
};
