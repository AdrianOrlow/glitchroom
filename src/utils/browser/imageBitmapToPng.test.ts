import { imageBitmapToPng } from "./imageBitmapToPng";

describe("imageBitmapToPng", () => {
  describe("when a worker cannot provide OffscreenCanvas", () => {
    it("encodes the transferred bitmap through a DOM canvas", async () => {
      const drawImage = vi.fn();
      const canvas = {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ({ drawImage })),
        toBlob: vi.fn((callback: BlobCallback) => {
          callback({
            arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
          } as Blob);
        }),
      } as unknown as HTMLCanvasElement;
      vi.spyOn(document, "createElement").mockReturnValue(canvas);
      const bitmap = { width: 640, height: 480 } as ImageBitmap;

      const bytes = await imageBitmapToPng(bitmap);

      expect(canvas.width).toBe(640);
      expect(canvas.height).toBe(480);
      expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0);
      expect(Array.from(bytes)).toEqual([1, 2, 3]);
    });
  });
});
