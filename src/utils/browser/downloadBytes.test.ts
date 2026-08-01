import { withFileNameSuffix } from "./downloadBytes";

describe("withFileNameSuffix", () => {
  describe("when the name has an extension", () => {
    it("inserts the suffix before it", () => {
      expect(withFileNameSuffix("frame.jpg", "-darkroom")).toBe(
        "frame-darkroom.jpg",
      );
    });

    it("uses the last dot, not the first", () => {
      expect(withFileNameSuffix("my.photo.set.jpeg", "-x")).toBe(
        "my.photo.set-x.jpeg",
      );
    });
  });

  describe("when the name has no extension", () => {
    it("appends the suffix", () => {
      expect(withFileNameSuffix("frame", "-darkroom")).toBe("frame-darkroom");
    });
  });

  describe("when the name is a dotfile", () => {
    it("appends rather than splitting on the leading dot", () => {
      expect(withFileNameSuffix(".hidden", "-x")).toBe(".hidden-x");
    });
  });
});
