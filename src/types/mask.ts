export type MaskShape = "rect" | "ellipse";

export type MaskMode = "confine" | "protect";

export interface Mask {
  id: string;
  name: string;
  shape: MaskShape;
  x: number;
  y: number;
  width: number;
  height: number;
  mode: MaskMode;
  appliesToAllSteps: boolean;
}

export interface MaskPlan {
  masks: readonly Mask[];
  stepMasks: Readonly<Record<string, string>>;
}
