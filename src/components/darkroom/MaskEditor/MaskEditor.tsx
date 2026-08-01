import { twMerge } from "tailwind-merge";
import Icon from "@/components/shared/Icon/Icon";
import Select from "@/components/shared/Select/Select";
import type { Mask } from "@/types/mask";
import CollapsibleCard from "../CollapsibleCard/CollapsibleCard";
import {
  describeMask,
  MASK_ADD_TEST_ID,
  MASK_DRAW_TEST_ID,
  MASK_EDITOR_TEST_ID,
  MASK_EMPTY_TEST_ID,
  MASK_MODES,
  MASK_NAME_TEST_ID,
  MASK_REMOVE_TEST_ID,
  MASK_ROW_TEST_ID,
  MASK_SCOPES,
  MASK_SHAPES,
  MASK_SUMMARY_TEST_ID,
} from "./MaskEditor.constants";

interface Props {
  masks: readonly Mask[];
  usage: Readonly<Record<string, number>>;
  drawingMaskId?: string;
  onAdd: () => void;
  onUpdate: (id: string, patch: Partial<Mask>) => void;
  onRemove: (id: string) => void;
  onDraw: (id: string | undefined) => void;
}

const summarize = (masks: readonly Mask[]): string => {
  if (masks.length === 0) {
    return "whole frame";
  }

  const protectedCount = masks.filter(
    (mask) => mask.mode === "protect" && mask.appliesToAllSteps,
  ).length;
  const label = `${masks.length} ${masks.length === 1 ? "region" : "regions"}`;

  return protectedCount > 0 ? `${label} · ${protectedCount} protected` : label;
};

const MaskEditor = ({
  masks,
  usage,
  drawingMaskId,
  onAdd,
  onUpdate,
  onRemove,
  onDraw,
}: Props) => (
  <CollapsibleCard
    testId={MASK_EDITOR_TEST_ID}
    title="Regions"
    summary={summarize(masks)}
    defaultOpen
  >
    <div className="flex min-w-0 flex-col gap-2">
      {masks.length === 0 ? (
        <p
          data-testid={MASK_EMPTY_TEST_ID}
          className="rounded-xl border border-dashed border-neutral-800 px-4 py-6 text-center text-xs text-neutral-600"
        >
          No regions yet.
        </p>
      ) : undefined}

      {masks.map((mask) => {
        const isDrawing = drawingMaskId === mask.id;
        const used = usage[mask.id] ?? 0;

        return (
          <div
            key={mask.id}
            data-testid={MASK_ROW_TEST_ID}
            className={twMerge(
              "flex min-w-0 flex-col gap-2 rounded-xl border bg-neutral-900/60 p-2",
              isDrawing ? "border-brand-500" : "border-neutral-700",
            )}
          >
            <div className="flex min-w-0 items-center gap-2">
              <Icon
                name={mask.mode === "protect" ? "shield" : "marquee"}
                className={twMerge(
                  "size-5 shrink-0",
                  mask.mode === "protect"
                    ? "text-amber-400"
                    : "text-neutral-600",
                )}
              />

              <input
                type="text"
                data-testid={MASK_NAME_TEST_ID}
                value={mask.name}
                aria-label={`Name of ${mask.name}`}
                maxLength={48}
                onChange={(event) =>
                  onUpdate(mask.id, { name: event.target.value })
                }
                className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 py-1 text-sm font-medium text-neutral-100 hover:border-neutral-700 focus:border-neutral-600 focus:outline-none"
              />

              <button
                type="button"
                data-icon-button
                data-testid={MASK_DRAW_TEST_ID}
                aria-label={`Select ${mask.name} on the photograph`}
                aria-pressed={isDrawing}
                title={
                  isDrawing
                    ? "Drag on the photograph, or press again to cancel"
                    : "Select this region on the photograph"
                }
                onClick={() => onDraw(isDrawing ? undefined : mask.id)}
                className={twMerge(
                  "flex shrink-0 items-center justify-center rounded-full transition-colors hover:bg-neutral-800",
                  isDrawing
                    ? "bg-brand-600 text-white hover:bg-brand-600"
                    : "text-neutral-400 hover:text-brand-400",
                )}
              >
                <Icon name="marquee" className="size-5" />
              </button>

              <button
                type="button"
                data-icon-button
                data-testid={MASK_REMOVE_TEST_ID}
                aria-label={`Remove ${mask.name}`}
                title="Remove this region"
                onClick={() => onRemove(mask.id)}
                className="flex shrink-0 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-red-400"
              >
                <Icon name="trash" className="size-5" />
              </button>
            </div>

            {isDrawing ? (
              <p className="px-1 text-[11px] font-medium text-brand-400">
                Drag a region on the photograph.
              </p>
            ) : undefined}

            <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-neutral-800 bg-neutral-950/40 p-2">
              <Select
                label="Effect"
                value={mask.mode}
                options={MASK_MODES}
                onChange={(mode) => onUpdate(mask.id, { mode })}
              />
              <Select
                label="Applies to"
                value={mask.appliesToAllSteps ? "all" : "steps"}
                options={MASK_SCOPES}
                onChange={(scope) =>
                  onUpdate(mask.id, { appliesToAllSteps: scope === "all" })
                }
              />
              <Select
                label="Shape"
                value={mask.shape}
                options={MASK_SHAPES}
                onChange={(shape) => onUpdate(mask.id, { shape })}
              />

              <p
                data-testid={MASK_SUMMARY_TEST_ID}
                className={twMerge(
                  "rounded-lg px-2 py-1.5 text-[11px]",
                  mask.mode === "protect"
                    ? "bg-amber-950/30 text-amber-300"
                    : "bg-brand-950/30 text-brand-300",
                )}
              >
                {describeMask(mask.mode, mask.appliesToAllSteps)}
              </p>
            </div>

            {!mask.appliesToAllSteps && used === 0 ? (
              <p className="px-1 text-[11px] text-neutral-500">
                No step selects it yet - pick it in a step's settings.
              </p>
            ) : undefined}
          </div>
        );
      })}

      <button
        type="button"
        data-testid={MASK_ADD_TEST_ID}
        title="Select a region of the photograph"
        onClick={onAdd}
        className="inline-flex min-w-0 items-center justify-center gap-2 border border-neutral-700 bg-transparent text-[11px] font-medium text-neutral-400 transition-colors hover:border-neutral-500 hover:bg-neutral-900 hover:text-neutral-200"
      >
        <Icon name="plus" />
        Add region
      </button>
    </div>
  </CollapsibleCard>
);

export default MaskEditor;
