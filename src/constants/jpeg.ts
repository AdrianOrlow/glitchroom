export const JPEG_MARKER = {
  TEM: 0x01,
  SOF0: 0xc0,
  SOF1: 0xc1,
  SOF2: 0xc2,
  SOF3: 0xc3,
  DHT: 0xc4,
  SOF5: 0xc5,
  SOF6: 0xc6,
  SOF7: 0xc7,
  SOF9: 0xc9,
  SOF10: 0xca,
  SOF11: 0xcb,
  SOF13: 0xcd,
  SOF14: 0xce,
  SOF15: 0xcf,
  RST0: 0xd0,
  RST7: 0xd7,
  SOI: 0xd8,
  EOI: 0xd9,
  SOS: 0xda,
  DQT: 0xdb,
  DNL: 0xdc,
  DRI: 0xdd,
  APP0: 0xe0,
  APP15: 0xef,
  COM: 0xfe,
} as const;

export const MARKER_PREFIX = 0xff;

export const STANDALONE_MARKERS: ReadonlySet<number> = new Set([
  JPEG_MARKER.SOI,
  JPEG_MARKER.EOI,
  JPEG_MARKER.TEM,
  JPEG_MARKER.RST0,
  JPEG_MARKER.RST0 + 1,
  JPEG_MARKER.RST0 + 2,
  JPEG_MARKER.RST0 + 3,
  JPEG_MARKER.RST0 + 4,
  JPEG_MARKER.RST0 + 5,
  JPEG_MARKER.RST0 + 6,
  JPEG_MARKER.RST7,
]);

export const BASELINE_SOF_MARKERS: ReadonlySet<number> = new Set([
  JPEG_MARKER.SOF0,
  JPEG_MARKER.SOF1,
]);

export const isRestartMarker = (marker: number): boolean =>
  marker >= JPEG_MARKER.RST0 && marker <= JPEG_MARKER.RST7;

export const ZIGZAG_ORDER: readonly number[] = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40,
  48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29,
  22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54,
  47, 55, 62, 63,
];

export const BLOCK_SIZE = 64;
export const BLOCK_EDGE = 8;

export const STANDARD_LUMINANCE_QUANT: readonly number[] = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16,
  24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109,
  103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
];

export const STANDARD_CHROMINANCE_QUANT: readonly number[] = [
  17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56,
  99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99,
];
