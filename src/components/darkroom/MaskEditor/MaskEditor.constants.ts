import type { SelectOption } from "@/components/shared/Select/Select";
import type { MaskMode, MaskShape } from "@/types/mask";

export const MASK_EDITOR_TEST_ID = "mask-editor";
export const MASK_EMPTY_TEST_ID = "mask-empty";
export const MASK_ADD_TEST_ID = "mask-add";
export const MASK_ROW_TEST_ID = "mask-row";
export const MASK_NAME_TEST_ID = "mask-name";
export const MASK_DRAW_TEST_ID = "mask-draw";
export const MASK_REMOVE_TEST_ID = "mask-remove";
export const MASK_SUMMARY_TEST_ID = "mask-summary";

export const MASK_SHAPES: readonly SelectOption<MaskShape>[] = [
  { value: "rect", label: "Rectangle" },
  { value: "ellipse", label: "Ellipse" },
];

export const MASK_MODES: readonly SelectOption<MaskMode>[] = [
  { value: "confine", label: "Damage only inside" },
  { value: "protect", label: "Keep inside untouched" },
];

export const MASK_SCOPES: readonly SelectOption<"steps" | "all">[] = [
  { value: "steps", label: "Steps that select it" },
  { value: "all", label: "Every step" },
];

export const describeMask = (
  mode: MaskMode,
  appliesToAllSteps: boolean,
): string => {
  if (mode === "protect") {
    return appliesToAllSteps
      ? "Nothing in the recipe can touch this region."
      : "Steps that select it work everywhere except this region.";
  }

  return appliesToAllSteps
    ? "Every step in the recipe works only inside this region."
    : "Steps that select it work only inside this region.";
};
