import { fireEvent, render } from "@testing-library/react";
import type { Mask } from "@/types/mask";
import PreviewCanvas from "./PreviewCanvas";
import {
  PREVIEW_CANVAS_TEST_ID,
  PREVIEW_COMPARE_TEST_ID,
  PREVIEW_DROP_HINT_TEST_ID,
  PREVIEW_MASK_HINT_TEST_ID,
  PREVIEW_MASK_TEST_ID,
  PREVIEW_REMOVE_TEST_ID,
  PREVIEW_RENDERING_GLOW_TEST_ID,
  PREVIEW_REVERT_TEST_ID,
  PREVIEW_SELECTION_TEST_ID,
  PREVIEW_STALE_TEST_ID,
  PREVIEW_UNDECODABLE_TEST_ID,
  PREVIEW_ZOOM_RESET_TEST_ID,
} from "./PreviewCanvas.constants";

const buildMask = (overrides: Partial<Mask> = {}): Mask => ({
  id: "mask-1",
  name: "Mask 1",
  shape: "rect",
  x: 0.25,
  y: 0.25,
  width: 0.5,
  height: 0.5,
  mode: "confine",
  appliesToAllSteps: false,
  ...overrides,
});

const renderPreview = (
  overrides: Partial<Parameters<typeof PreviewCanvas>[0]> = {},
) =>
  render(
    <PreviewCanvas
      bitmap={undefined}
      originalBitmap={{ width: 1200, height: 800 } as ImageBitmap}
      decodable
      isRendering={false}
      isStale={false}
      onFile={vi.fn()}
      onRevert={vi.fn()}
      onRemove={vi.fn()}
      {...overrides}
    />,
  );

const dropTargetOf = (canvas: HTMLElement) =>
  canvas.parentElement as HTMLElement;

describe("<PreviewCanvas />", () => {
  describe("when the decoder refuses the mutated buffer", () => {
    it("shows the undecodable state instead of crashing", () => {
      const { getByTestId } = renderPreview({ decodable: false });

      expect(getByTestId(PREVIEW_UNDECODABLE_TEST_ID)).toBeInTheDocument();
      expect(getByTestId(PREVIEW_CANVAS_TEST_ID)).toBeInTheDocument();
    });

    it("tells the user export still returns the previewed bytes", () => {
      const { getByTestId } = renderPreview({ decodable: false });

      expect(getByTestId(PREVIEW_UNDECODABLE_TEST_ID)).toHaveTextContent(
        /export will hand you exactly them/i,
      );
    });
  });

  describe("when the buffer decodes", () => {
    it("shows no error state", () => {
      const { queryByTestId } = renderPreview();

      expect(
        queryByTestId(PREVIEW_UNDECODABLE_TEST_ID),
      ).not.toBeInTheDocument();
    });
  });

  describe("when a render is in flight", () => {
    it("shows the developing indicator and an animated glow", () => {
      const { getByText, getByTestId } = renderPreview({ isRendering: true });

      expect(getByText("developing")).toBeInTheDocument();
      expect(getByTestId(PREVIEW_RENDERING_GLOW_TEST_ID)).toHaveAttribute(
        "data-active",
        "true",
      );
    });

    it("eases the glow out after rendering finishes", () => {
      const { getByTestId } = renderPreview();

      expect(getByTestId(PREVIEW_RENDERING_GLOW_TEST_ID)).toHaveAttribute(
        "data-active",
        "false",
      );
    });
  });

  describe("when the comparison button is used", () => {
    it("shows the original only while the button is held", () => {
      const { getByTestId } = renderPreview();
      const button = getByTestId(PREVIEW_COMPARE_TEST_ID);

      expect(button).toHaveTextContent("Original");
      expect(button).toHaveAttribute("aria-pressed", "false");

      fireEvent.pointerDown(button);
      expect(button).toHaveAttribute("aria-pressed", "true");

      fireEvent.pointerUp(button);
      expect(button).toHaveAttribute("aria-pressed", "false");
    });

    it("keeps the preview viewport size when source resolutions differ", () => {
      const bitmap = { width: 400, height: 300 } as ImageBitmap;
      const originalBitmap = { width: 1200, height: 900 } as ImageBitmap;
      const { getByTestId } = renderPreview({ bitmap, originalBitmap });
      const button = getByTestId(PREVIEW_COMPARE_TEST_ID);
      const canvas = getByTestId(PREVIEW_CANVAS_TEST_ID) as HTMLCanvasElement;

      expect(canvas.width).toBe(400);
      expect(canvas.height).toBe(300);

      fireEvent.pointerDown(button);

      expect(canvas.width).toBe(400);
      expect(canvas.height).toBe(300);
    });

    it("returns to the modified result when the pointer leaves", () => {
      const { getByTestId } = renderPreview();
      const button = getByTestId(PREVIEW_COMPARE_TEST_ID);

      fireEvent.pointerDown(button);
      fireEvent.pointerLeave(button);

      expect(button).toHaveAttribute("aria-pressed", "false");
    });
  });

  describe("when an area is selected", () => {
    it("shows the selection and enables zoom reset", () => {
      const { getByTestId, queryByTestId } = renderPreview();
      const canvas = getByTestId(PREVIEW_CANVAS_TEST_ID) as HTMLCanvasElement;
      canvas.width = 1000;
      canvas.height = 600;
      vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
        left: 0,
        top: 0,
        width: 1000,
        height: 600,
      } as DOMRect);

      fireEvent.pointerDown(canvas, {
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.pointerMove(canvas, {
        pointerId: 1,
        clientX: 500,
        clientY: 400,
      });
      expect(getByTestId(PREVIEW_SELECTION_TEST_ID)).toBeInTheDocument();
      fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 500, clientY: 400 });

      expect(queryByTestId(PREVIEW_SELECTION_TEST_ID)).not.toBeInTheDocument();
      expect(getByTestId(PREVIEW_ZOOM_RESET_TEST_ID)).toBeEnabled();
      expect(getByTestId(PREVIEW_ZOOM_RESET_TEST_ID)).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      fireEvent.click(getByTestId(PREVIEW_ZOOM_RESET_TEST_ID));
      expect(getByTestId(PREVIEW_ZOOM_RESET_TEST_ID)).toBeDisabled();
      expect(getByTestId(PREVIEW_ZOOM_RESET_TEST_ID)).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    });
  });

  describe("when the recipe carries masks", () => {
    const measuredCanvas = (canvas: HTMLCanvasElement) => {
      canvas.width = 1000;
      canvas.height = 600;
      vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
        left: 0,
        top: 0,
        width: 1000,
        height: 600,
      } as DOMRect);

      return canvas;
    };

    it("outlines each one over the photograph", () => {
      const { getByTestId, getAllByTestId, rerender } = renderPreview({
        masks: [buildMask(), buildMask({ id: "mask-2", name: "Mask 2" })],
      });

      measuredCanvas(getByTestId(PREVIEW_CANVAS_TEST_ID) as HTMLCanvasElement);
      rerender(
        <PreviewCanvas
          bitmap={undefined}
          decodable
          isRendering={false}
          isStale={false}
          masks={[buildMask(), buildMask({ id: "mask-2", name: "Mask 2" })]}
          onFile={vi.fn()}
          onRevert={vi.fn()}
          onRemove={vi.fn()}
        />,
      );

      const outlines = getAllByTestId(PREVIEW_MASK_TEST_ID);

      expect(outlines).toHaveLength(2);
      expect(outlines[0]).toHaveTextContent("Mask 1");
    });

    it("marks a protected region as untouched rather than filled", () => {
      const { getByTestId, rerender } = renderPreview({
        masks: [buildMask({ mode: "protect" })],
      });

      measuredCanvas(getByTestId(PREVIEW_CANVAS_TEST_ID) as HTMLCanvasElement);
      rerender(
        <PreviewCanvas
          bitmap={undefined}
          decodable
          isRendering={false}
          isStale={false}
          masks={[buildMask({ mode: "protect" })]}
          onFile={vi.fn()}
          onRevert={vi.fn()}
          onRemove={vi.fn()}
        />,
      );

      expect(getByTestId(PREVIEW_MASK_TEST_ID)).toHaveTextContent(/protected/i);
    });
  });

  describe("when a mask is armed for drawing", () => {
    const drag = (canvas: HTMLCanvasElement) => {
      canvas.width = 1000;
      canvas.height = 600;
      vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
        left: 0,
        top: 0,
        width: 1000,
        height: 600,
      } as DOMRect);

      fireEvent.pointerDown(canvas, {
        pointerId: 1,
        clientX: 100,
        clientY: 60,
      });
      fireEvent.pointerMove(canvas, {
        pointerId: 1,
        clientX: 600,
        clientY: 360,
      });
      fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 600, clientY: 360 });
    };

    it("reports the dragged region in normalized frame coordinates", () => {
      const onMaskDrawn = vi.fn();
      const { getByTestId } = renderPreview({
        drawingMaskId: "mask-1",
        onMaskDrawn,
      });

      drag(getByTestId(PREVIEW_CANVAS_TEST_ID) as HTMLCanvasElement);

      expect(onMaskDrawn).toHaveBeenCalledWith("mask-1", {
        x: 0.1,
        y: 0.1,
        width: 0.5,
        height: 0.5,
      });
    });

    it("does not zoom on the same drag", () => {
      const { getByTestId } = renderPreview({
        drawingMaskId: "mask-1",
        onMaskDrawn: vi.fn(),
      });

      drag(getByTestId(PREVIEW_CANVAS_TEST_ID) as HTMLCanvasElement);

      expect(getByTestId(PREVIEW_ZOOM_RESET_TEST_ID)).toBeDisabled();
    });

    it("tells the user what the drag will do", () => {
      const { getByTestId } = renderPreview({ drawingMaskId: "mask-1" });

      expect(getByTestId(PREVIEW_MASK_HINT_TEST_ID)).toHaveTextContent(
        /drag to set this mask/i,
      );
    });

    it("says nothing while no mask is armed", () => {
      const { queryByTestId } = renderPreview();

      expect(queryByTestId(PREVIEW_MASK_HINT_TEST_ID)).not.toBeInTheDocument();
    });
  });

  describe("when a step failed", () => {
    it("warns that the picture is not the recipe", () => {
      const { getByTestId } = renderPreview({ isStale: true });

      expect(getByTestId(PREVIEW_STALE_TEST_ID)).toHaveTextContent(
        /not the recipe in the sidebar/i,
      );
    });

    it("shows no warning when every step ran", () => {
      const { queryByTestId } = renderPreview();

      expect(queryByTestId(PREVIEW_STALE_TEST_ID)).not.toBeInTheDocument();
    });
  });

  describe("when a file is dropped onto the preview", () => {
    it("replaces the loaded photograph", () => {
      const onFile = vi.fn();
      const file = new File([new Uint8Array([0xff, 0xd8])], "next.jpg", {
        type: "image/jpeg",
      });
      const { getByTestId } = renderPreview({ onFile });

      fireEvent.drop(dropTargetOf(getByTestId(PREVIEW_CANVAS_TEST_ID)), {
        dataTransfer: { files: [file] },
      });

      expect(onFile).toHaveBeenCalledWith(file);
    });

    it("hints at the replacement while a file is dragged over", () => {
      const { getByTestId, queryByTestId } = renderPreview();
      const target = dropTargetOf(getByTestId(PREVIEW_CANVAS_TEST_ID));

      expect(queryByTestId(PREVIEW_DROP_HINT_TEST_ID)).not.toBeInTheDocument();

      fireEvent.dragEnter(target);
      expect(getByTestId(PREVIEW_DROP_HINT_TEST_ID)).toBeInTheDocument();

      fireEvent.dragEnter(getByTestId(PREVIEW_CANVAS_TEST_ID));
      fireEvent.dragLeave(target);
      expect(getByTestId(PREVIEW_DROP_HINT_TEST_ID)).toBeInTheDocument();

      fireEvent.dragLeave(getByTestId(PREVIEW_CANVAS_TEST_ID));
      fireEvent.dragLeave(target);
      expect(queryByTestId(PREVIEW_DROP_HINT_TEST_ID)).not.toBeInTheDocument();
    });

    it("ignores a drop that carries no file", () => {
      const onFile = vi.fn();
      const { getByTestId } = renderPreview({ onFile });

      fireEvent.drop(dropTargetOf(getByTestId(PREVIEW_CANVAS_TEST_ID)), {
        dataTransfer: { files: [] },
      });

      expect(onFile).not.toHaveBeenCalled();
    });
  });

  describe("when the remove button is pressed", () => {
    it("removes the loaded image", () => {
      const onRemove = vi.fn();
      const { getByTestId } = renderPreview({ onRemove });

      fireEvent.click(getByTestId(PREVIEW_REMOVE_TEST_ID));

      expect(onRemove).toHaveBeenCalledTimes(1);
    });
  });

  describe("when the revert button is pressed", () => {
    it("restores the original image", () => {
      const onRevert = vi.fn();
      const { getByTestId } = renderPreview({ onRevert });

      fireEvent.click(getByTestId(PREVIEW_REVERT_TEST_ID));

      expect(onRevert).toHaveBeenCalledTimes(1);
    });
  });
});
