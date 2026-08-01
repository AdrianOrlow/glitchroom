import { JPEG_MARKER } from "@/constants/jpeg";
import { sanitizeScanBytes } from "./sanitizeScanBytes";

const wholeBuffer = (bytes: Uint8Array) => ({ start: 0, end: bytes.length });

describe("sanitizeScanBytes", () => {
  describe("when the stream is already legal", () => {
    it("leaves stuffed pairs alone", () => {
      const bytes = Uint8Array.of(0x12, 0xff, 0x00, 0x34);
      const demoted = sanitizeScanBytes(bytes, wholeBuffer(bytes));

      expect(demoted).toBe(0);
      expect(Array.from(bytes)).toEqual([0x12, 0xff, 0x00, 0x34]);
    });

    it("leaves restart markers alone", () => {
      const bytes = Uint8Array.of(
        0x12,
        0xff,
        JPEG_MARKER.RST0,
        0x34,
        0xff,
        JPEG_MARKER.RST7,
      );
      const demoted = sanitizeScanBytes(bytes, wholeBuffer(bytes));

      expect(demoted).toBe(0);
      expect(bytes[2]).toBe(JPEG_MARKER.RST0);
      expect(bytes[5]).toBe(JPEG_MARKER.RST7);
    });
  });

  describe("when a structural edit has produced a bogus marker", () => {
    it("demotes the 0xFF and keeps the length", () => {
      const bytes = Uint8Array.of(0x12, 0xff, JPEG_MARKER.SOS, 0x34);
      const demoted = sanitizeScanBytes(bytes, wholeBuffer(bytes));

      expect(demoted).toBe(1);
      expect(Array.from(bytes)).toEqual([0x12, 0xfe, JPEG_MARKER.SOS, 0x34]);
    });

    it("demotes a trailing 0xFF that has nothing to protect it", () => {
      const bytes = Uint8Array.of(0x12, 0x34, 0xff);
      const demoted = sanitizeScanBytes(bytes, wholeBuffer(bytes));

      expect(demoted).toBe(1);
      expect(bytes[2]).toBe(0xfe);
    });

    it("handles a run of consecutive 0xFF bytes", () => {
      const bytes = Uint8Array.of(0xff, 0xff, 0xff, 0x00);
      const demoted = sanitizeScanBytes(bytes, wholeBuffer(bytes));

      expect(demoted).toBe(2);
      expect(Array.from(bytes)).toEqual([0xfe, 0xfe, 0xff, 0x00]);
    });
  });

  describe("when a range is given", () => {
    it("never touches bytes outside it", () => {
      const bytes = Uint8Array.of(0xff, JPEG_MARKER.SOS, 0xff, JPEG_MARKER.SOS);

      sanitizeScanBytes(bytes, { start: 2, end: 4 });

      expect(Array.from(bytes)).toEqual([
        0xff,
        JPEG_MARKER.SOS,
        0xfe,
        JPEG_MARKER.SOS,
      ]);
    });
  });
});
