import { render } from "@testing-library/react";
import Thumbnail from "./Thumbnail";
import {
  THUMBNAIL_FAILED_TEST_ID,
  THUMBNAIL_RENDERING_GLOW_TEST_ID,
  THUMBNAIL_TEST_ID,
} from "./Thumbnail.constants";

describe("<Thumbnail />", () => {
  describe("when no result has arrived yet", () => {
    it("shows the pending state", () => {
      const { getByTestId } = render(
        <Thumbnail bitmap={undefined} isPending />,
      );

      expect(getByTestId(THUMBNAIL_TEST_ID)).toBeInTheDocument();
      expect(getByTestId(THUMBNAIL_RENDERING_GLOW_TEST_ID)).toHaveAttribute(
        "data-active",
        "true",
      );
    });

    it("does not claim the result failed", () => {
      const { queryByTestId } = render(
        <Thumbnail bitmap={undefined} isPending decodable={false} />,
      );

      expect(queryByTestId(THUMBNAIL_FAILED_TEST_ID)).not.toBeInTheDocument();
    });
  });

  describe("when the worker could not decode the candidate", () => {
    it("says so instead of showing an empty box", () => {
      const { getByTestId } = render(
        <Thumbnail bitmap={undefined} decodable={false} />,
      );

      expect(getByTestId(THUMBNAIL_FAILED_TEST_ID)).toHaveTextContent(
        "undecodable",
      );
    });
  });

  describe("when a bitmap is available", () => {
    it("shows no failed state", () => {
      const { queryByTestId } = render(
        <Thumbnail bitmap={undefined} decodable isPending={false} />,
      );

      expect(queryByTestId(THUMBNAIL_FAILED_TEST_ID)).not.toBeInTheDocument();
    });

    it("eases the rendering glow out", () => {
      const { getByTestId } = render(
        <Thumbnail bitmap={undefined} decodable isPending={false} />,
      );

      expect(getByTestId(THUMBNAIL_RENDERING_GLOW_TEST_ID)).toHaveAttribute(
        "data-active",
        "false",
      );
    });

    it("keeps the complete bitmap frame", () => {
      const drawImage = vi.fn();
      const context = { drawImage } as unknown as CanvasRenderingContext2D;
      const getContext = vi
        .spyOn(HTMLCanvasElement.prototype, "getContext")
        .mockReturnValue(context);
      const bitmap = { width: 220, height: 165 } as ImageBitmap;
      const { getByTestId } = render(<Thumbnail bitmap={bitmap} />);
      const canvas = getByTestId(THUMBNAIL_TEST_ID) as HTMLCanvasElement;

      expect(canvas.width).toBe(220);
      expect(canvas.height).toBe(165);
      expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0);

      getContext.mockRestore();
    });
  });
});
