import { type DragEvent, type KeyboardEvent, useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";
import Icon from "@/components/shared/Icon/Icon";
import Select from "@/components/shared/Select/Select";
import {
  isMaskableOpKind,
  OP_DESCRIPTIONS,
  OP_LABELS,
} from "@/constants/pipeline";
import type { Mask } from "@/types/mask";
import type { PipelineNote, PipelineStep } from "@/types/pipeline";
import {
  NO_MASK_VALUE,
  STEP_CARD_TEST_ID,
  STEP_DUPLICATE_TEST_ID,
  STEP_EXPAND_TEST_ID,
  STEP_FAILURE_TEST_ID,
  STEP_HANDLE_TEST_ID,
  STEP_MASK_BADGE_TEST_ID,
  STEP_MASK_TEST_ID,
  STEP_MOVE_DOWN_TEST_ID,
  STEP_MOVE_UP_TEST_ID,
  STEP_NOT_REACHED_TEST_ID,
  STEP_NOTE_TEST_ID,
  STEP_PARAMS_TEST_ID,
  STEP_RANDOMIZE_TEST_ID,
  STEP_REMOVE_TEST_ID,
  STEP_TOGGLE_TEST_ID,
} from "./PipelineStepCard.constants";
import StepParams from "./StepParams/StepParams";

interface Props {
  step: PipelineStep;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  isDragging: boolean;
  renderState?: "failed" | "not-reached";
  note?: PipelineNote;
  frame?: { mcusPerLine: number; totalMcus: number };
  masks?: readonly Mask[];
  maskId?: string;
  onToggle: () => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onMove: (toIndex: number) => void;
  onParamsChange: (patch: Record<string, unknown>) => void;
  onMaskChange?: (maskId: string | undefined) => void;
  onRandomizeValues: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOverHalf: (isBottomHalf: boolean) => void;
}

const PipelineStepCard = ({
  step,
  index,
  isFirst,
  isLast,
  isDragging,
  renderState,
  note,
  frame,
  masks = [],
  maskId,
  onToggle,
  onRemove,
  onDuplicate,
  onMove,
  onParamsChange,
  onMaskChange,
  onRandomizeValues,
  onDragStart,
  onDragEnd,
  onDragOverHalf,
}: Props) => {
  const [isGrabbed, setIsGrabbed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const canMask = isMaskableOpKind(step.kind);
  const activeMask = masks.find((mask) => mask.id === maskId);
  const selectableMasks = masks.filter((mask) => !mask.appliesToAllSteps);

  useEffect(() => {
    if (renderState === "failed") {
      setIsExpanded(true);
    }
  }, [renderState]);

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();

    const bounds = event.currentTarget.getBoundingClientRect();
    onDragOverHalf(event.clientY > bounds.top + bounds.height / 2);
  };

  const handleHandleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowUp" && !isFirst) {
      event.preventDefault();
      onMove(index - 1);
    }

    if (event.key === "ArrowDown" && !isLast) {
      event.preventDefault();
      onMove(index + 1);
    }
  };

  return (
    <li
      data-testid={STEP_CARD_TEST_ID}
      draggable={isGrabbed}
      onPointerDownCapture={(event) => {
        const target = event.target;

        if (!(target instanceof Element)) {
          return;
        }

        const isHandle = target.closest(
          `[data-testid="${STEP_HANDLE_TEST_ID}"]`,
        );
        const isInteractive = target.closest(
          "button, input, select, textarea, a, [role='slider'], [data-no-card-drag]",
        );

        setIsGrabbed(isHandle !== null || isInteractive === null);
      }}
      onPointerUp={() => setIsGrabbed(false)}
      onDragStart={(event) => {
        if (!isGrabbed) {
          event.preventDefault();
          return;
        }

        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = "move";
        }

        onDragStart();
      }}
      onDragEnd={() => {
        setIsGrabbed(false);
        onDragEnd();
      }}
      onDragOver={handleDragOver}
      className={twMerge(
        "flex w-full min-w-0 flex-col gap-3 rounded-xl border bg-neutral-900/60 p-3",
        step.enabled ? "border-neutral-700" : "border-neutral-800 opacity-50",
        renderState === "failed" ? "border-red-500 bg-red-950/20" : undefined,
        renderState === "not-reached" ? "opacity-50" : undefined,
        isDragging ? "opacity-30" : "",
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          data-icon-button
          data-testid={STEP_HANDLE_TEST_ID}
          aria-label={`Reorder ${OP_LABELS[step.kind]}`}
          title="Drag to reorder, or press the arrow keys"
          onKeyDown={handleHandleKeyDown}
          className="flex shrink-0 cursor-grab items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-800 hover:text-neutral-300 active:cursor-grabbing"
        >
          <Icon name="grip" className="size-5" />
        </button>

        <h3
          title={OP_DESCRIPTIONS[step.kind]}
          className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-100"
        >
          {OP_LABELS[step.kind]}
        </h3>

        {activeMask ? (
          <span
            data-testid={STEP_MASK_BADGE_TEST_ID}
            title={`${activeMask.mode === "protect" ? "Works everywhere except" : "Confined to"} ${activeMask.name}`}
            className="flex shrink-0 items-center gap-1 rounded-full bg-brand-950/60 px-2 py-0.5 text-[10px] font-medium text-brand-300"
          >
            <Icon name="marquee" className="size-3" />
            <span className="max-w-20 truncate">{activeMask.name}</span>
          </span>
        ) : undefined}

        <button
          type="button"
          data-icon-button
          data-testid={STEP_TOGGLE_TEST_ID}
          aria-label={`${step.enabled ? "Disable" : "Enable"} ${OP_LABELS[step.kind]}`}
          aria-pressed={step.enabled}
          title={step.enabled ? "Disable this step" : "Enable this step"}
          onClick={onToggle}
          className={twMerge(
            "flex shrink-0 items-center justify-center rounded-full transition-colors hover:bg-neutral-800",
            step.enabled
              ? "text-neutral-300 hover:text-brand-400"
              : "text-neutral-600 hover:text-neutral-300",
          )}
        >
          <Icon name={step.enabled ? "visible" : "hidden"} className="size-5" />
        </button>

        <button
          type="button"
          data-icon-button
          data-testid={STEP_EXPAND_TEST_ID}
          aria-label={`${isExpanded ? "Collapse" : "Expand"} ${OP_LABELS[step.kind]} settings`}
          aria-expanded={isExpanded}
          title={isExpanded ? "Collapse settings" : "Expand settings"}
          onClick={() => setIsExpanded((current) => !current)}
          className="flex shrink-0 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-brand-400"
        >
          <Icon
            name="chevron-down"
            className={twMerge(
              "size-5 transition-transform",
              isExpanded ? "rotate-180" : undefined,
            )}
          />
        </button>
      </div>

      {renderState === "failed" ? (
        <p
          data-testid={STEP_FAILURE_TEST_ID}
          className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-xs font-medium text-red-300"
        >
          Render stopped at step {index + 1}
        </p>
      ) : undefined}

      {renderState === "not-reached" ? (
        <p
          data-testid={STEP_NOT_REACHED_TEST_ID}
          className="px-3 text-[11px] font-medium text-neutral-600"
        >
          Not reached
        </p>
      ) : undefined}

      {isExpanded ? (
        <>
          <div
            data-testid={STEP_PARAMS_TEST_ID}
            data-no-card-drag
            className="flex min-w-0 flex-col gap-3 rounded-lg border border-neutral-800 bg-neutral-950/40 p-3"
          >
            {canMask && selectableMasks.length > 0 ? (
              <div data-testid={STEP_MASK_TEST_ID} className="min-w-0">
                <Select
                  label="Region"
                  value={maskId ?? NO_MASK_VALUE}
                  options={[
                    { value: NO_MASK_VALUE, label: "Whole frame" },
                    ...selectableMasks.map((mask) => ({
                      value: mask.id,
                      label:
                        mask.mode === "protect"
                          ? `Outside ${mask.name}`
                          : mask.name,
                    })),
                  ]}
                  hint={
                    activeMask?.mode === "protect"
                      ? "Works everywhere except this region."
                      : undefined
                  }
                  onChange={(maskId) =>
                    onMaskChange?.(
                      maskId === NO_MASK_VALUE ? undefined : maskId,
                    )
                  }
                />
              </div>
            ) : undefined}

            <StepParams step={step} frame={frame} onChange={onParamsChange} />
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              data-icon-button
              data-testid={STEP_MOVE_UP_TEST_ID}
              aria-label={`Move ${OP_LABELS[step.kind]} earlier`}
              title="Move earlier"
              disabled={isFirst}
              onClick={() => onMove(index - 1)}
              className="flex items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-neutral-100 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Icon name="arrow-up" className="size-5" />
            </button>
            <button
              type="button"
              data-icon-button
              data-testid={STEP_MOVE_DOWN_TEST_ID}
              aria-label={`Move ${OP_LABELS[step.kind]} later`}
              title="Move later"
              disabled={isLast}
              onClick={() => onMove(index + 1)}
              className="flex items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-neutral-100 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Icon name="arrow-down" className="size-5" />
            </button>
            <button
              type="button"
              data-icon-button
              data-testid={STEP_DUPLICATE_TEST_ID}
              aria-label={`Duplicate ${OP_LABELS[step.kind]}`}
              title="Duplicate this step"
              onClick={onDuplicate}
              className="flex items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-neutral-100"
            >
              <Icon name="duplicate" className="size-5" />
            </button>
            <button
              type="button"
              data-icon-button
              data-testid={STEP_RANDOMIZE_TEST_ID}
              aria-label={`Randomize ${OP_LABELS[step.kind]} values`}
              title="Randomize this step's values"
              onClick={onRandomizeValues}
              className="flex items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-neutral-100"
            >
              <Icon name="sliders" className="size-5" />
            </button>

            <button
              type="button"
              data-icon-button
              data-testid={STEP_REMOVE_TEST_ID}
              aria-label={`Remove ${OP_LABELS[step.kind]}`}
              title="Remove this step"
              onClick={onRemove}
              className="ml-auto flex items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-red-400"
            >
              <Icon name="trash" className="size-5" />
            </button>
          </div>
        </>
      ) : undefined}

      {note ? (
        <p
          data-testid={STEP_NOTE_TEST_ID}
          data-level={note.level}
          className={twMerge(
            "rounded-lg px-3 py-2 text-xs",
            note.level === "error"
              ? "bg-red-950/40 text-red-300"
              : "bg-neutral-900/60 text-neutral-400",
          )}
        >
          {note.message}
        </p>
      ) : undefined}
    </li>
  );
};

export default PipelineStepCard;
