import { render } from "@testing-library/react";
import Icon from "./Icon";
import { ICON_TEST_ID, ICONS } from "./Icon.constants";
import type { IconName } from "./Icon.types";

describe("<Icon />", () => {
  describe("when a name is given", () => {
    it("draws that glyph on the shared grid", () => {
      const { getByTestId } = render(<Icon name="trash" />);
      const icon = getByTestId(ICON_TEST_ID);

      expect(icon).toHaveAttribute("viewBox", "0 0 24 24");
      expect(icon).toHaveAttribute("data-icon", "trash");
      expect(icon.querySelectorAll("path")).toHaveLength(
        ICONS.trash.paths.length,
      );
    });

    it("stays decorative so the label comes from the control", () => {
      const { getByTestId } = render(<Icon name="close" />);

      expect(getByTestId(ICON_TEST_ID)).toHaveAttribute("aria-hidden", "true");
    });
  });

  describe("when a class name is given", () => {
    it("overrides the default size", () => {
      const { getByTestId } = render(<Icon name="plus" className="size-6" />);

      expect(getByTestId(ICON_TEST_ID)).toHaveClass("size-6");
      expect(getByTestId(ICON_TEST_ID)).not.toHaveClass("size-4");
    });
  });

  describe("when the whole set is rendered", () => {
    it("gives every icon at least one path", () => {
      for (const name of Object.keys(ICONS) as IconName[]) {
        expect(ICONS[name].paths.length).toBeGreaterThan(0);
      }
    });
  });
});
