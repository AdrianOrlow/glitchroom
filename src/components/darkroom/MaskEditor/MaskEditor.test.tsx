import { fireEvent, render } from "@testing-library/react";
import type { Mask } from "@/types/mask";
import MaskEditor from "./MaskEditor";
import {
  MASK_ADD_TEST_ID,
  MASK_DRAW_TEST_ID,
  MASK_EDITOR_TEST_ID,
  MASK_EMPTY_TEST_ID,
  MASK_NAME_TEST_ID,
  MASK_REMOVE_TEST_ID,
  MASK_ROW_TEST_ID,
  MASK_SUMMARY_TEST_ID,
} from "./MaskEditor.constants";

const buildMask = (overrides: Partial<Mask> = {}): Mask => ({
  id: "mask-1",
  name: "Region 1",
  shape: "rect",
  x: 0.25,
  y: 0.25,
  width: 0.5,
  height: 0.5,
  mode: "confine",
  appliesToAllSteps: false,
  ...overrides,
});

const renderEditor = (
  overrides: Partial<Parameters<typeof MaskEditor>[0]> = {},
) =>
  render(
    <MaskEditor
      masks={[]}
      usage={{}}
      onAdd={vi.fn()}
      onUpdate={vi.fn()}
      onRemove={vi.fn()}
      onDraw={vi.fn()}
      {...overrides}
    />,
  );

describe("<MaskEditor />", () => {
  describe("when nothing has been selected", () => {
    it("says so, and the card summary reports the whole frame", () => {
      const { getByTestId } = renderEditor();

      expect(getByTestId(MASK_EMPTY_TEST_ID)).toHaveTextContent(/no regions/i);
      expect(getByTestId(MASK_EDITOR_TEST_ID)).toHaveTextContent(
        /whole frame/i,
      );
    });
  });

  describe("when a region is added", () => {
    it("asks the store for one", () => {
      const onAdd = vi.fn();
      const { getByTestId } = renderEditor({ onAdd });

      fireEvent.click(getByTestId(MASK_ADD_TEST_ID));

      expect(onAdd).toHaveBeenCalledTimes(1);
    });
  });

  describe("when regions exist", () => {
    it("lists one row per region", () => {
      const { getAllByTestId } = renderEditor({
        masks: [buildMask(), buildMask({ id: "mask-2", name: "Region 2" })],
      });

      expect(getAllByTestId(MASK_ROW_TEST_ID)).toHaveLength(2);
    });

    it("renames one on edit", () => {
      const onUpdate = vi.fn();
      const { getByTestId } = renderEditor({ masks: [buildMask()], onUpdate });

      fireEvent.change(getByTestId(MASK_NAME_TEST_ID), {
        target: { value: "Sky" },
      });

      expect(onUpdate).toHaveBeenCalledWith("mask-1", { name: "Sky" });
    });

    it("offers no coordinate sliders - the picture is the control", () => {
      const { queryByLabelText } = renderEditor({ masks: [buildMask()] });

      expect(queryByLabelText("Left")).not.toBeInTheDocument();
      expect(queryByLabelText("Width")).not.toBeInTheDocument();
    });

    it("removes one", () => {
      const onRemove = vi.fn();
      const { getByTestId } = renderEditor({ masks: [buildMask()], onRemove });

      fireEvent.click(getByTestId(MASK_REMOVE_TEST_ID));

      expect(onRemove).toHaveBeenCalledWith("mask-1");
    });
  });

  describe("when the effect is chosen", () => {
    it("switches between damaging and keeping the region", () => {
      const onUpdate = vi.fn();
      const { getByLabelText } = renderEditor({
        masks: [buildMask()],
        onUpdate,
      });

      fireEvent.change(getByLabelText("Effect"), {
        target: { value: "protect" },
      });

      expect(onUpdate).toHaveBeenCalledWith("mask-1", { mode: "protect" });
    });

    it("spells out what confining a region does", () => {
      const { getByTestId } = renderEditor({ masks: [buildMask()] });

      expect(getByTestId(MASK_SUMMARY_TEST_ID)).toHaveTextContent(
        /work only inside this region/i,
      );
    });

    it("spells out what protecting a region does", () => {
      const { getByTestId } = renderEditor({
        masks: [buildMask({ mode: "protect" })],
      });

      expect(getByTestId(MASK_SUMMARY_TEST_ID)).toHaveTextContent(
        /everywhere except this region/i,
      );
    });
  });

  describe("when a region is bound to the whole recipe", () => {
    it("offers the scope as a choice rather than a hidden toggle", () => {
      const onUpdate = vi.fn();
      const { getByLabelText } = renderEditor({
        masks: [buildMask()],
        onUpdate,
      });

      fireEvent.change(getByLabelText("Applies to"), {
        target: { value: "all" },
      });

      expect(onUpdate).toHaveBeenCalledWith("mask-1", {
        appliesToAllSteps: true,
      });
    });

    it("promises the region is safe from the entire recipe", () => {
      const { getByTestId } = renderEditor({
        masks: [buildMask({ mode: "protect", appliesToAllSteps: true })],
      });

      expect(getByTestId(MASK_SUMMARY_TEST_ID)).toHaveTextContent(
        /nothing in the recipe can touch this region/i,
      );
    });

    it("does not nag about no step selecting it", () => {
      const { queryByText } = renderEditor({
        masks: [buildMask({ appliesToAllSteps: true })],
      });

      expect(queryByText(/no step selects it/i)).not.toBeInTheDocument();
    });
  });

  describe("when drawing is armed", () => {
    it("arms the region the button belongs to", () => {
      const onDraw = vi.fn();
      const { getByTestId } = renderEditor({ masks: [buildMask()], onDraw });

      fireEvent.click(getByTestId(MASK_DRAW_TEST_ID));

      expect(onDraw).toHaveBeenCalledWith("mask-1");
    });

    it("presses again to cancel rather than trapping the pointer", () => {
      const onDraw = vi.fn();
      const { getByTestId } = renderEditor({
        masks: [buildMask()],
        drawingMaskId: "mask-1",
        onDraw,
      });
      const button = getByTestId(MASK_DRAW_TEST_ID);

      expect(button).toHaveAttribute("aria-pressed", "true");

      fireEvent.click(button);

      expect(onDraw).toHaveBeenCalledWith(undefined);
    });
  });

  describe("when a region no step uses is shown", () => {
    it("points at where it gets picked", () => {
      const { getByText } = renderEditor({ masks: [buildMask()], usage: {} });

      expect(getByText(/no step selects it yet/i)).toBeInTheDocument();
    });

    it("says nothing once a step uses it", () => {
      const { queryByText } = renderEditor({
        masks: [buildMask()],
        usage: { "mask-1": 2 },
      });

      expect(queryByText(/no step selects it yet/i)).not.toBeInTheDocument();
    });
  });
});
