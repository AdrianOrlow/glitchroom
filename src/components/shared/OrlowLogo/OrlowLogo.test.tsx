import { render } from "@testing-library/react";
import OrlowLogo from "./OrlowLogo";

describe("<OrlowLogo />", () => {
  describe("when rendered", () => {
    it("inherits its colour and preserves the supplied proportions", () => {
      const { container } = render(<OrlowLogo className="text-white" />);
      const logo = container.querySelector("svg");

      expect(logo).toHaveClass("fill-current", "text-white");
      expect(logo).toHaveAttribute("viewBox", "0 0 78.425 24.058");
    });
  });
});
