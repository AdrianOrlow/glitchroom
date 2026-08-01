import type { Mask } from "@/types/mask";

export const MIN_MASK_EXTENT = 0.01;

const clampUnit = (value: number): number =>
  Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));

const createMaskId = (masks: readonly Mask[]): string => {
  const taken = new Set(masks.map((mask) => mask.id));
  let index = 1;

  while (taken.has(`mask-${index}`)) {
    index += 1;
  }

  return `mask-${index}`;
};

export const createMask = (masks: readonly Mask[]): Mask => ({
  id: createMaskId(masks),
  name: `Region ${masks.length + 1}`,
  shape: "rect",
  x: 0.25,
  y: 0.25,
  width: 0.5,
  height: 0.5,
  mode: "confine",
  appliesToAllSteps: false,
});

export const clampMask = (mask: Mask): Mask => ({
  ...mask,
  x: clampUnit(mask.x),
  y: clampUnit(mask.y),
  width: Math.max(MIN_MASK_EXTENT, clampUnit(mask.width)),
  height: Math.max(MIN_MASK_EXTENT, clampUnit(mask.height)),
});
