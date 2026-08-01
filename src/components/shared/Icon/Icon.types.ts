export type IconName =
  | "arrow-down"
  | "arrow-up"
  | "check"
  | "chevron-down"
  | "close"
  | "dice"
  | "download"
  | "duplicate"
  | "grip"
  | "hidden"
  | "marquee"
  | "plus"
  | "restore"
  | "shield"
  | "shuffle"
  | "sliders"
  | "trash"
  | "upload"
  | "visible";

export interface IconDefinition {
  paths: readonly string[];
  strokeWidth?: number;
}
