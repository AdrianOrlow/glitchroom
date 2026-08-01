import { fireEvent, render } from "@testing-library/react";
import { THUMBNAIL_TEST_ID } from "@/components/shared/Thumbnail/Thumbnail.constants";
import PreviewTooltip from "./PreviewTooltip";
import { PREVIEW_TOOLTIP_TEST_ID } from "./PreviewTooltip.constants";

describe("<PreviewTooltip />", () => {
  describe("when a thumbnail has already been rendered", () => {
    it("reuses it in a larger hover preview", () => {
      const bitmap = { width: 220, height: 165 } as ImageBitmap;
      const { container, getByTestId } = render(
        <div>
          <PreviewTooltip
            thumbnail={{ bitmap, decodable: true }}
            label="Byte mutation"
          />
        </div>,
      );

      fireEvent.pointerEnter(container.firstElementChild!);

      expect(getByTestId(PREVIEW_TOOLTIP_TEST_ID)).toHaveAccessibleName(
        "Byte mutation preview",
      );
      expect(getByTestId(THUMBNAIL_TEST_ID)).toBeInTheDocument();
      expect(getByTestId(PREVIEW_TOOLTIP_TEST_ID).parentElement).toBe(
        document.body,
      );
    });
  });
});
