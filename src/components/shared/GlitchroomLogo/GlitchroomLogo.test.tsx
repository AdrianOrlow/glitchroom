import { render, screen } from "@testing-library/react";
import GlitchroomLogo from "./GlitchroomLogo";

describe("<GlitchroomLogo />", () => {
  describe("when rendered", () => {
    it("exposes the undistorted product name to assistive technology", () => {
      render(<GlitchroomLogo />);

      expect(screen.getByRole("img", { name: "glitchroom" })).toBeVisible();
    });

    it("keeps room outside the generated glitch layers", () => {
      render(<GlitchroomLogo />);

      expect(screen.getAllByText("glitch")).toHaveLength(1);
      expect(screen.getAllByText("room")).toHaveLength(1);
    });
  });
});
