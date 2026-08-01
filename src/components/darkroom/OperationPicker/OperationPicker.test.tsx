import { fireEvent, render } from "@testing-library/react";
import { PREVIEW_TOOLTIP_TEST_ID } from "@/components/darkroom/PreviewTooltip/PreviewTooltip.constants";
import {
  THUMBNAIL_FAILED_TEST_ID,
  THUMBNAIL_RENDERING_GLOW_TEST_ID,
} from "@/components/shared/Thumbnail/Thumbnail.constants";
import { JPEG_OP_KINDS } from "@/constants/pipeline";
import OperationPicker, { operationThumbnailKey } from "./OperationPicker";
import { OPERATION_OPTION_TEST_ID } from "./OperationPicker.constants";

const renderPicker = (
  overrides: Partial<Parameters<typeof OperationPicker>[0]> = {},
) =>
  render(
    <OperationPicker
      kinds={JPEG_OP_KINDS}
      thumbnails={{}}
      onAdd={vi.fn()}
      {...overrides}
    />,
  );

describe("<OperationPicker />", () => {
  describe("when the picker is shown", () => {
    it("offers one option per operation", () => {
      const { getAllByTestId } = renderPicker();

      expect(getAllByTestId(OPERATION_OPTION_TEST_ID)).toHaveLength(
        JPEG_OP_KINDS.length,
      );
    });

    it("provides a larger hover preview for every operation", () => {
      const { getAllByTestId, getByTestId, queryByTestId } = renderPicker();
      const options = getAllByTestId(OPERATION_OPTION_TEST_ID);

      for (const option of options) {
        fireEvent.pointerEnter(option.parentElement!);
        expect(getByTestId(PREVIEW_TOOLTIP_TEST_ID)).toBeInTheDocument();
        fireEvent.pointerLeave(option.parentElement!);
        expect(queryByTestId(PREVIEW_TOOLTIP_TEST_ID)).not.toBeInTheDocument();
      }
    });

    it("names each operation", () => {
      const { getAllByText } = renderPicker();

      expect(getAllByText("Restart bands")).toHaveLength(1);
      expect(getAllByText("DC band drift")).toHaveLength(1);
      expect(getAllByText("Corruption events")).toHaveLength(1);
      expect(getAllByText("Coefficient corruption")).toHaveLength(1);
    });
  });

  describe("when an option is chosen", () => {
    it("adds that operation", () => {
      const onAdd = vi.fn();
      const { getAllByTestId } = renderPicker({ onAdd });

      fireEvent.click(getAllByTestId(OPERATION_OPTION_TEST_ID)[1]);

      expect(onAdd).toHaveBeenCalledWith(JPEG_OP_KINDS[1]);
    });
  });

  describe("when previews are still rendering", () => {
    it("activates the shimmer on every option", () => {
      const { getAllByTestId } = renderPicker();

      const glows = getAllByTestId(THUMBNAIL_RENDERING_GLOW_TEST_ID);

      expect(glows).toHaveLength(JPEG_OP_KINDS.length);
      expect(glows.every((glow) => glow.dataset.active === "true")).toBe(true);
    });
  });

  describe("when a preview could not be decoded", () => {
    it("says so on that option only", () => {
      const { getAllByTestId } = renderPicker({
        thumbnails: {
          [operationThumbnailKey("jpeg.restart")]: {
            bitmap: undefined,
            decodable: false,
          },
        },
      });

      fireEvent.pointerEnter(
        getAllByTestId(OPERATION_OPTION_TEST_ID)[0].parentElement!,
      );

      expect(getAllByTestId(THUMBNAIL_FAILED_TEST_ID)).toHaveLength(2);
    });
  });
});
