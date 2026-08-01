import { fireEvent, render } from "@testing-library/react";
import CollapsibleCard from "./CollapsibleCard";

describe("<CollapsibleCard />", () => {
  describe("when it is secondary content", () => {
    it("starts collapsed and exposes its summary", () => {
      const { getByText } = render(
        <CollapsibleCard title="Engine" summary="JPEG stream">
          Settings
        </CollapsibleCard>,
      );

      const card = getByText("Engine").closest("details");

      expect(card).not.toHaveAttribute("open");
      expect(getByText("JPEG stream")).toBeInTheDocument();
      fireEvent.click(getByText("Engine").closest("summary")!);
      expect(card).toHaveAttribute("open");
    });
  });

  describe("when it is the primary work area", () => {
    it("can start expanded", () => {
      const { getByText } = render(
        <CollapsibleCard title="Pipeline" summary="2 steps" defaultOpen>
          Steps
        </CollapsibleCard>,
      );

      expect(getByText("Pipeline").closest("details")).toHaveAttribute("open");
    });
  });

  describe("when its content is active", () => {
    it("highlights the card and its summary", () => {
      const { getByText } = render(
        <CollapsibleCard title="Presets" summary="Fine grain" highlighted>
          Settings
        </CollapsibleCard>,
      );

      expect(getByText("Presets").closest("details")).toHaveClass(
        "border-brand-700/80",
      );
      expect(getByText("Fine grain")).toHaveClass("text-brand-300");
    });
  });
});
