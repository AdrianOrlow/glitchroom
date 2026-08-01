export interface JpegSegment {
  marker: number;
  offset: number;
  payloadOffset: number;
  payloadLength: number;
}

export interface ScanRange {
  start: number;
  end: number;
}

export interface JpegStructure {
  segments: JpegSegment[];
  scan: ScanRange;
}

export interface FrameComponent {
  id: number;
  horizontalSampling: number;
  verticalSampling: number;
  quantizationTableId: number;
  blocksPerMcu: number;
  blocksPerLine: number;
  blocksPerColumn: number;
}

export interface JpegFrame {
  precision: number;
  width: number;
  height: number;
  components: FrameComponent[];
  maxHorizontalSampling: number;
  maxVerticalSampling: number;
  mcusPerLine: number;
  mcusPerColumn: number;
  totalMcus: number;
}

export interface HuffmanTableSpec {
  counts: Uint8Array;
  symbols: Uint8Array;
}

export interface HuffmanDecodeTable {
  minCode: Int32Array;
  maxCode: Int32Array;
  valPtr: Int32Array;
  symbols: Uint8Array;
}

export interface HuffmanEncodeTable {
  codes: Int32Array;
  lengths: Uint8Array;
}

export interface ScanComponentSelector {
  componentIndex: number;
  dcTableId: number;
  acTableId: number;
}

export interface ScanCodingSpec {
  dcTableSpecs: (HuffmanTableSpec | undefined)[];
  acTableSpecs: (HuffmanTableSpec | undefined)[];
  scanSelectors: ScanComponentSelector[];
}

export interface DecodedScan {
  frame: JpegFrame;
  coefficients: Int16Array[];
  restartInterval: number;
}
