import { render } from "@testing-library/react";
import GithubLogo from "./GithubLogo";

describe("<GithubLogo />", () => {
  describe("when rendered", () => {
    it("inherits its colour and keeps the mark's proportions", () => {
      const { container } = render(<GithubLogo className="text-white" />);
      const logo = container.querySelector("svg");

      expect(logo).toHaveClass("fill-current", "text-white");
      expect(logo).toHaveAttribute("viewBox", "0 0 16 16");
    });

    it("is hidden from assistive technology, so the link supplies the name", () => {
      const { container } = render(<GithubLogo />);

      expect(container.querySelector("svg")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
    });
  });
});
