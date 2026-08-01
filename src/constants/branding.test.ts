import { appendSoftwareCredit, SOFTWARE_CREDIT } from "./branding";

describe("appendSoftwareCredit", () => {
  describe("when nothing was recorded before", () => {
    it("is just the credit", () => {
      expect(appendSoftwareCredit()).toBe(SOFTWARE_CREDIT);
      expect(appendSoftwareCredit("")).toBe(SOFTWARE_CREDIT);
      expect(appendSoftwareCredit("   ")).toBe(SOFTWARE_CREDIT);
    });
  });

  describe("when another tool was recorded", () => {
    it("goes on the end of the list", () => {
      expect(appendSoftwareCredit("Adobe Lightroom 13.0")).toBe(
        `Adobe Lightroom 13.0; ${SOFTWARE_CREDIT}`,
      );
    });

    it("keeps a list that was already a list", () => {
      expect(appendSoftwareCredit("Ver.1.00; Adobe Lightroom 13.0")).toBe(
        `Ver.1.00; Adobe Lightroom 13.0; ${SOFTWARE_CREDIT}`,
      );
    });
  });

  describe("when the file has been through here before", () => {
    it("does not append a second copy", () => {
      const once = appendSoftwareCredit("Adobe Lightroom 13.0");

      expect(appendSoftwareCredit(once)).toBe(once);
    });
  });

  describe("when the credit is written", () => {
    it("names the site so the file says where it came from", () => {
      expect(SOFTWARE_CREDIT).toContain("glitchroom.orlow.me");
    });
  });
});
