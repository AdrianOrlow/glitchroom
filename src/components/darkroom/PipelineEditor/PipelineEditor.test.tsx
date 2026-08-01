import { fireEvent, render } from "@testing-library/react";
import { OP_LABELS } from "@/constants/pipeline";
import type { Mask } from "@/types/mask";
import type { Pipeline, PipelineStep } from "@/types/pipeline";
import PipelineEditor from "./PipelineEditor";
import {
  PIPELINE_DROP_MARKER_TEST_ID,
  PIPELINE_EMPTY_TEST_ID,
  PIPELINE_RANDOMIZE_TEST_ID,
  PIPELINE_RANDOMIZE_VALUES_TEST_ID,
} from "./PipelineEditor.constants";
import {
  STEP_CARD_TEST_ID,
  STEP_DUPLICATE_TEST_ID,
  STEP_EXPAND_TEST_ID,
  STEP_FAILURE_TEST_ID,
  STEP_HANDLE_TEST_ID,
  STEP_MASK_BADGE_TEST_ID,
  STEP_MASK_TEST_ID,
  STEP_MOVE_DOWN_TEST_ID,
  STEP_NOT_REACHED_TEST_ID,
  STEP_NOTE_TEST_ID,
  STEP_PARAMS_TEST_ID,
  STEP_RANDOMIZE_TEST_ID,
  STEP_REMOVE_TEST_ID,
  STEP_TOGGLE_TEST_ID,
} from "./PipelineStepCard/PipelineStepCard.constants";

const restartStep: PipelineStep = {
  id: "restart-1",
  kind: "jpeg.restart",
  enabled: true,
  params: { bandsPerRow: 8 },
};

const reverseStep: PipelineStep = {
  id: "reverse-1",
  kind: "jpeg.reverse",
  enabled: true,
  params: { rangeStart: 10, rangeEnd: 20 },
};

const duplicateStep: PipelineStep = {
  id: "duplicate-1",
  kind: "jpeg.duplicate",
  enabled: true,
  params: { sourceStart: 10, length: 5, targetStart: 50 },
};

const buildPipeline = (steps: PipelineStep[]): Pipeline => ({
  version: 2,
  seed: "test",
  source: "jpeg",
  demosaic: 3,
  steps,
});

const renderEditor = (
  steps: PipelineStep[],
  overrides: Partial<Parameters<typeof PipelineEditor>[0]> = {},
) =>
  render(
    <PipelineEditor
      pipeline={buildPipeline(steps)}
      notes={[]}
      onRemoveStep={vi.fn()}
      onDuplicateStep={vi.fn()}
      onToggleStep={vi.fn()}
      onMoveStep={vi.fn()}
      onParamsChange={vi.fn()}
      onStepMaskChange={vi.fn()}
      onRandomize={vi.fn()}
      onRandomizeValues={vi.fn()}
      onRandomizeStepValues={vi.fn()}
      {...overrides}
    />,
  );

const dragCard = (
  cards: HTMLElement[],
  handles: HTMLElement[],
  from: number,
  to: number,
  half: "top" | "bottom",
) => {
  fireEvent.pointerDown(handles[from]);
  fireEvent.dragStart(cards[from], { dataTransfer: { effectAllowed: "" } });

  const target = cards[to];
  vi.spyOn(target, "getBoundingClientRect").mockReturnValue({
    top: 0,
    height: 100,
    bottom: 100,
    left: 0,
    right: 0,
    width: 0,
    x: 0,
    y: 0,
    toJSON: () => "",
  });

  fireEvent.dragOver(target, { clientY: half === "top" ? 10 : 90 });
};

describe("<PipelineEditor />", () => {
  describe("when the pipeline is empty", () => {
    it("says the file passes through untouched", () => {
      const { getByTestId } = renderEditor([]);

      expect(getByTestId(PIPELINE_EMPTY_TEST_ID)).toBeInTheDocument();
    });

    it("still offers to generate a complete pipeline", () => {
      const onRandomize = vi.fn();
      const { getByTestId } = renderEditor([], { onRandomize });

      fireEvent.click(getByTestId(PIPELINE_RANDOMIZE_TEST_ID));

      expect(onRandomize).toHaveBeenCalledTimes(1);
    });

    it("disables value randomization when there are no values", () => {
      const { getByTestId } = renderEditor([]);

      expect(getByTestId(PIPELINE_RANDOMIZE_VALUES_TEST_ID)).toBeDisabled();
    });
  });

  describe("when the pipeline has steps", () => {
    it("renders one card per step, in order", () => {
      const { getAllByTestId } = renderEditor([restartStep, reverseStep]);
      const cards = getAllByTestId(STEP_CARD_TEST_ID);

      expect(cards).toHaveLength(2);
      expect(cards[0]).toHaveTextContent(OP_LABELS[restartStep.kind]);
      expect(cards[1]).toHaveTextContent(OP_LABELS[reverseStep.kind]);
    });

    it("can randomize values without requesting a new list", () => {
      const onRandomizeValues = vi.fn();
      const { getByTestId } = renderEditor([restartStep], {
        onRandomizeValues,
      });

      fireEvent.click(getByTestId(PIPELINE_RANDOMIZE_VALUES_TEST_ID));

      expect(onRandomizeValues).toHaveBeenCalledTimes(1);
    });

    it("reveals parameters only for the step being edited", () => {
      const { getAllByTestId, queryAllByTestId } = renderEditor([
        restartStep,
        reverseStep,
      ]);

      expect(queryAllByTestId(STEP_PARAMS_TEST_ID)).toHaveLength(0);
      fireEvent.click(getAllByTestId(STEP_EXPAND_TEST_ID)[0]);

      expect(queryAllByTestId(STEP_PARAMS_TEST_ID)).toHaveLength(1);
    });
  });

  describe("when a step is toggled", () => {
    it("reports the step id from the collapsed row", () => {
      const onToggleStep = vi.fn();
      const { getAllByTestId } = renderEditor([restartStep, reverseStep], {
        onToggleStep,
      });

      fireEvent.click(getAllByTestId(STEP_TOGGLE_TEST_ID)[1]);

      expect(onToggleStep).toHaveBeenCalledWith("reverse-1");
    });
  });

  describe("when a step is opened", () => {
    it("offers removing and duplicating it", () => {
      const onRemoveStep = vi.fn();
      const onDuplicateStep = vi.fn();
      const { getAllByTestId, queryAllByTestId } = renderEditor(
        [restartStep, reverseStep],
        { onRemoveStep, onDuplicateStep },
      );

      expect(queryAllByTestId(STEP_REMOVE_TEST_ID)).toHaveLength(0);

      fireEvent.click(getAllByTestId(STEP_EXPAND_TEST_ID)[0]);
      fireEvent.click(getAllByTestId(STEP_REMOVE_TEST_ID)[0]);
      fireEvent.click(getAllByTestId(STEP_DUPLICATE_TEST_ID)[0]);

      expect(onRemoveStep).toHaveBeenCalledWith("restart-1");
      expect(onDuplicateStep).toHaveBeenCalledWith("restart-1");
    });

    it("can redraw that step's values alone", () => {
      const onRandomizeStepValues = vi.fn();
      const { getAllByTestId } = renderEditor([restartStep, reverseStep], {
        onRandomizeStepValues,
      });

      fireEvent.click(getAllByTestId(STEP_EXPAND_TEST_ID)[1]);
      fireEvent.click(getAllByTestId(STEP_RANDOMIZE_TEST_ID)[0]);

      expect(onRandomizeStepValues).toHaveBeenCalledWith("reverse-1");
    });
  });

  describe("when a step is moved with the arrow buttons", () => {
    it("reports the source and target index", () => {
      const onMoveStep = vi.fn();
      const { getAllByTestId } = renderEditor([restartStep, reverseStep], {
        onMoveStep,
      });

      fireEvent.click(getAllByTestId(STEP_EXPAND_TEST_ID)[0]);
      fireEvent.click(getAllByTestId(STEP_MOVE_DOWN_TEST_ID)[0]);

      expect(onMoveStep).toHaveBeenCalledWith(0, 1);
    });
  });

  describe("when a step is reordered from the keyboard", () => {
    it("moves on the arrow keys without opening the step", () => {
      const onMoveStep = vi.fn();
      const { getAllByTestId } = renderEditor([restartStep, reverseStep], {
        onMoveStep,
      });

      fireEvent.keyDown(getAllByTestId(STEP_HANDLE_TEST_ID)[0], {
        key: "ArrowDown",
      });

      expect(onMoveStep).toHaveBeenCalledWith(0, 1);
    });

    it("ignores a move past the end of the pipeline", () => {
      const onMoveStep = vi.fn();
      const { getAllByTestId } = renderEditor([restartStep, reverseStep], {
        onMoveStep,
      });

      fireEvent.keyDown(getAllByTestId(STEP_HANDLE_TEST_ID)[0], {
        key: "ArrowUp",
      });

      expect(onMoveStep).not.toHaveBeenCalled();
    });
  });

  describe("when a card is dragged", () => {
    it("can be grabbed from the card surface", () => {
      const { getAllByTestId } = renderEditor([restartStep, reverseStep]);
      const cards = getAllByTestId(STEP_CARD_TEST_ID);

      expect(cards[0]).toHaveAttribute("draggable", "false");

      fireEvent.pointerDown(cards[0]);

      expect(getAllByTestId(STEP_CARD_TEST_ID)[0]).toHaveAttribute(
        "draggable",
        "true",
      );
    });

    it("does not grab the card from an interactive parameter control", () => {
      const { getAllByTestId, getAllByRole } = renderEditor([
        restartStep,
        reverseStep,
      ]);

      fireEvent.click(getAllByTestId(STEP_EXPAND_TEST_ID)[0]);
      fireEvent.pointerDown(getAllByRole("slider")[0]);

      expect(getAllByTestId(STEP_CARD_TEST_ID)[0]).toHaveAttribute(
        "draggable",
        "false",
      );
    });

    it("shows a drop marker where the step would land", () => {
      const { getAllByTestId, queryByTestId } = renderEditor([
        restartStep,
        reverseStep,
      ]);

      expect(
        queryByTestId(PIPELINE_DROP_MARKER_TEST_ID),
      ).not.toBeInTheDocument();

      dragCard(
        getAllByTestId(STEP_CARD_TEST_ID),
        getAllByTestId(STEP_HANDLE_TEST_ID),
        0,
        1,
        "bottom",
      );

      expect(queryByTestId(PIPELINE_DROP_MARKER_TEST_ID)).toBeInTheDocument();
    });

    it("reorders on drop", () => {
      const onMoveStep = vi.fn();
      const { getAllByTestId } = renderEditor(
        [restartStep, reverseStep, duplicateStep],
        { onMoveStep },
      );
      const cards = getAllByTestId(STEP_CARD_TEST_ID);

      dragCard(cards, getAllByTestId(STEP_HANDLE_TEST_ID), 2, 0, "top");
      fireEvent.dragEnd(cards[2]);

      expect(onMoveStep).toHaveBeenCalledWith(2, 0);
    });

    it("does not fire a move when the step is dropped back where it was", () => {
      const onMoveStep = vi.fn();
      const { getAllByTestId } = renderEditor([restartStep, reverseStep], {
        onMoveStep,
      });
      const cards = getAllByTestId(STEP_CARD_TEST_ID);

      dragCard(cards, getAllByTestId(STEP_HANDLE_TEST_ID), 0, 0, "top");
      fireEvent.dragEnd(cards[0]);

      expect(onMoveStep).not.toHaveBeenCalled();
    });
  });

  describe("when a step produced a note", () => {
    it("shows it on that step's card only", () => {
      const { getAllByTestId } = renderEditor([restartStep, reverseStep], {
        notes: [
          {
            stepId: "restart-1",
            level: "error",
            message: "This file is progressive.",
          },
        ],
      });

      const shown = getAllByTestId(STEP_NOTE_TEST_ID);

      expect(shown).toHaveLength(1);
      expect(shown[0]).toHaveTextContent("This file is progressive.");
    });

    it("distinguishes an informational note from a failure", () => {
      const { getByTestId } = renderEditor([restartStep], {
        notes: [
          { stepId: "restart-1", level: "info", message: "Mask ignored." },
        ],
      });

      expect(getByTestId(STEP_NOTE_TEST_ID)).toHaveAttribute(
        "data-level",
        "info",
      );
    });
  });

  describe("when regions have been selected", () => {
    const masks: Mask[] = [
      {
        id: "mask-1",
        name: "Subject",
        shape: "rect",
        x: 0.2,
        y: 0.2,
        width: 0.4,
        height: 0.4,
        mode: "confine",
        appliesToAllSteps: false,
      },
    ];

    const renderWithMasks = (
      steps: PipelineStep[],
      overrides: Partial<Parameters<typeof PipelineEditor>[0]> = {},
    ) => renderEditor(steps, { masks, ...overrides });

    it("offers the mask on a step that can be confined", () => {
      const { getAllByTestId, getByTestId, getByLabelText } = renderWithMasks([
        reverseStep,
      ]);

      fireEvent.click(getAllByTestId(STEP_EXPAND_TEST_ID)[0]);

      expect(getByTestId(STEP_MASK_TEST_ID)).toBeInTheDocument();
      expect(getByLabelText("Region")).toHaveValue("");
    });

    it("does not offer one on a step that works on the whole scan", () => {
      const { getAllByTestId, queryByTestId } = renderWithMasks([restartStep]);

      fireEvent.click(getAllByTestId(STEP_EXPAND_TEST_ID)[0]);

      expect(queryByTestId(STEP_MASK_TEST_ID)).not.toBeInTheDocument();
    });

    it("confines the step to the chosen region", () => {
      const onStepMaskChange = vi.fn();
      const { getAllByTestId, getByLabelText } = renderWithMasks(
        [reverseStep],
        {
          onStepMaskChange,
        },
      );

      fireEvent.click(getAllByTestId(STEP_EXPAND_TEST_ID)[0]);
      fireEvent.change(getByLabelText("Region"), {
        target: { value: "mask-1" },
      });

      expect(onStepMaskChange).toHaveBeenCalledWith("reverse-1", "mask-1");
    });

    it("releases it back to the whole frame", () => {
      const onStepMaskChange = vi.fn();
      const { getAllByTestId, getByLabelText } = renderWithMasks(
        [reverseStep],
        { stepMasks: { [reverseStep.id]: "mask-1" }, onStepMaskChange },
      );

      fireEvent.click(getAllByTestId(STEP_EXPAND_TEST_ID)[0]);
      fireEvent.change(getByLabelText("Region"), { target: { value: "" } });

      expect(onStepMaskChange).toHaveBeenCalledWith("reverse-1", undefined);
    });

    it("names the region on the collapsed row", () => {
      const { getByTestId } = renderWithMasks([reverseStep], {
        stepMasks: { [reverseStep.id]: "mask-1" },
      });

      expect(getByTestId(STEP_MASK_BADGE_TEST_ID)).toHaveTextContent("Subject");
    });

    it("shows no badge on an unconfined step", () => {
      const { queryByTestId } = renderWithMasks([reverseStep]);

      expect(queryByTestId(STEP_MASK_BADGE_TEST_ID)).not.toBeInTheDocument();
    });
  });

  describe("when rendering stops on a step", () => {
    it("identifies its position and marks later steps as not reached", () => {
      const { getByTestId, getAllByTestId } = renderEditor(
        [restartStep, reverseStep, duplicateStep],
        { failedStepId: "reverse-1" },
      );

      expect(getByTestId(STEP_FAILURE_TEST_ID)).toHaveTextContent(
        "Render stopped at step 2",
      );
      expect(getAllByTestId(STEP_NOT_REACHED_TEST_ID)).toHaveLength(1);
    });
  });
});
