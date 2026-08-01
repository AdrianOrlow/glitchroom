import { Fragment, type ReactNode, useState } from "react";
import Icon from "@/components/shared/Icon/Icon";
import type { Mask } from "@/types/mask";
import type { Pipeline, PipelineNote } from "@/types/pipeline";
import CollapsibleCard from "../CollapsibleCard/CollapsibleCard";
import {
  PIPELINE_DROP_MARKER_TEST_ID,
  PIPELINE_EDITOR_TEST_ID,
  PIPELINE_EMPTY_TEST_ID,
  PIPELINE_RANDOMIZE_TEST_ID,
  PIPELINE_RANDOMIZE_VALUES_TEST_ID,
} from "./PipelineEditor.constants";
import PipelineStepCard from "./PipelineStepCard/PipelineStepCard";
import { resolveDropTarget } from "./utils/resolveDropTarget";

interface Props {
  pipeline: Pipeline;
  notes: PipelineNote[];
  failedStepId?: string;
  frame?: { mcusPerLine: number; totalMcus: number };
  children?: ReactNode;
  onRemoveStep: (id: string) => void;
  onDuplicateStep: (id: string) => void;
  onToggleStep: (id: string) => void;
  onMoveStep: (fromIndex: number, toIndex: number) => void;
  onParamsChange: (id: string, patch: Record<string, unknown>) => void;
  masks?: readonly Mask[];
  stepMasks?: Readonly<Record<string, string>>;
  onStepMaskChange: (id: string, maskId: string | undefined) => void;
  onRandomize: () => void;
  onRandomizeValues: () => void;
  onRandomizeStepValues: (id: string) => void;
}

const PipelineEditor = ({
  pipeline,
  notes,
  failedStepId,
  frame,
  children,
  onRemoveStep,
  onDuplicateStep,
  onToggleStep,
  onMoveStep,
  masks,
  stepMasks,
  onParamsChange,
  onStepMaskChange,
  onRandomize,
  onRandomizeValues,
  onRandomizeStepValues,
}: Props) => {
  const [draggingIndex, setDraggingIndex] = useState<number | undefined>();
  const [dropIndex, setDropIndex] = useState<number | undefined>();

  const notesByStep = new Map(notes.map((note) => [note.stepId, note]));
  const failedIndex = pipeline.steps.findIndex(
    (step) => step.id === failedStepId,
  );

  const finishDrag = () => {
    if (draggingIndex !== undefined && dropIndex !== undefined) {
      const target = resolveDropTarget(draggingIndex, dropIndex);

      if (target !== undefined) {
        onMoveStep(draggingIndex, target);
      }
    }

    setDraggingIndex(undefined);
    setDropIndex(undefined);
  };

  const dropMarker = (gap: number) =>
    dropIndex === gap && draggingIndex !== undefined ? (
      <li
        aria-hidden
        data-testid={PIPELINE_DROP_MARKER_TEST_ID}
        className="h-0.5 rounded-full bg-brand-500"
      />
    ) : undefined;

  return (
    <CollapsibleCard
      testId={PIPELINE_EDITOR_TEST_ID}
      title="Pipeline"
      summary={`${pipeline.steps.length} ${pipeline.steps.length === 1 ? "step" : "steps"}`}
      defaultOpen
    >
      <div className="flex min-w-0 flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid={PIPELINE_RANDOMIZE_TEST_ID}
            title="Replace every pipeline step and parameter with a new random stack"
            onClick={onRandomize}
            className="inline-flex min-w-0 items-center justify-center gap-2 border border-neutral-700 bg-transparent text-[11px] font-medium text-neutral-400 transition-colors hover:border-neutral-500 hover:bg-neutral-900 hover:text-neutral-200"
          >
            <Icon name="shuffle" />
            Randomize pipeline
          </button>
          <button
            type="button"
            data-testid={PIPELINE_RANDOMIZE_VALUES_TEST_ID}
            disabled={pipeline.steps.length === 0}
            title="Randomize parameters without changing the operation list"
            onClick={onRandomizeValues}
            className="inline-flex min-w-0 items-center justify-center gap-2 border border-neutral-700 bg-transparent text-[11px] font-medium text-neutral-400 transition-colors hover:border-neutral-500 hover:bg-neutral-900 hover:text-neutral-200 disabled:cursor-not-allowed disabled:border-neutral-800 disabled:text-neutral-700"
          >
            <Icon name="sliders" />
            Randomize values
          </button>
        </div>

        {pipeline.steps.length === 0 ? (
          <p
            data-testid={PIPELINE_EMPTY_TEST_ID}
            className="rounded-xl border border-dashed border-neutral-800 px-4 py-6 text-center text-xs text-neutral-600"
          >
            No operations yet.
          </p>
        ) : (
          <ul
            className="flex min-w-0 flex-col gap-3"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              finishDrag();
            }}
          >
            {pipeline.steps.map((step, index) => (
              <Fragment key={step.id}>
                {dropMarker(index)}
                <PipelineStepCard
                  step={step}
                  index={index}
                  isFirst={index === 0}
                  isLast={index === pipeline.steps.length - 1}
                  isDragging={draggingIndex === index}
                  renderState={
                    index === failedIndex
                      ? "failed"
                      : failedIndex >= 0 && index > failedIndex
                        ? "not-reached"
                        : undefined
                  }
                  note={notesByStep.get(step.id)}
                  frame={frame}
                  onToggle={() => onToggleStep(step.id)}
                  onRemove={() => onRemoveStep(step.id)}
                  onDuplicate={() => onDuplicateStep(step.id)}
                  onMove={(toIndex) => onMoveStep(index, toIndex)}
                  masks={masks}
                  maskId={stepMasks?.[step.id]}
                  onParamsChange={(patch) => onParamsChange(step.id, patch)}
                  onMaskChange={(maskId) => onStepMaskChange(step.id, maskId)}
                  onRandomizeValues={() => onRandomizeStepValues(step.id)}
                  onDragStart={() => {
                    setDraggingIndex(index);
                    setDropIndex(index);
                  }}
                  onDragEnd={finishDrag}
                  onDragOverHalf={(isBottomHalf) => {
                    setDropIndex(isBottomHalf ? index + 1 : index);
                  }}
                />
              </Fragment>
            ))}
            {dropMarker(pipeline.steps.length)}
          </ul>
        )}

        {children}
      </div>
    </CollapsibleCard>
  );
};

export default PipelineEditor;
