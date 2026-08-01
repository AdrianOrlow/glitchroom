import type { ExportFormat } from "@/workers/protocol";
import type { DarkroomSource } from "../DarkroomTool/utils/useDarkroomWorker";
import {
  EXPORT_BAR_TEST_ID,
  EXPORT_BUTTON_TEST_ID,
  EXPORT_CORRUPTED_BUTTON_TEST_ID,
  EXPORT_STATS_TEST_ID,
} from "./ExportBar.constants";

interface Props {
  source: DarkroomSource | undefined;
  decodable: boolean;
  byteLength: number;
  durationMs: number;
  isRendering: boolean;
  exportingFormat?: ExportFormat;
  canExport: boolean;
  onExport: (format: ExportFormat) => void;
}

export const formatBytes = (bytes: number): string =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} kB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

const ExportBar = ({
  source,
  decodable,
  byteLength,
  durationMs,
  isRendering,
  exportingFormat,
  canExport,
  onExport,
}: Props) => {
  if (source === undefined) {
    return undefined;
  }

  const exportDisabled =
    isRendering || exportingFormat !== undefined || !canExport;

  return (
    <section
      data-testid={EXPORT_BAR_TEST_ID}
      className="flex flex-wrap items-center gap-2 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-3"
    >
      <div className="min-w-0 flex-1">
        <p
          data-testid={EXPORT_STATS_TEST_ID}
          className="truncate font-mono text-xs text-neutral-500 tabular-nums"
          title={source.name}
        >
          <span className="text-neutral-300">{source.name}</span> ·{" "}
          {source.width}×{source.height} · {source.totalMcus} MCU ·{" "}
          {formatBytes(source.byteLength)}
          {byteLength > 0
            ? ` → ${formatBytes(byteLength)} · ${Math.round(durationMs)} ms`
            : ""}
          {source.baseline ? "" : " · progressive (no restart transcode)"}
        </p>
      </div>

      <div className="ml-auto flex w-full items-center gap-2 sm:w-auto">
        <button
          type="button"
          data-testid={EXPORT_CORRUPTED_BUTTON_TEST_ID}
          disabled={exportDisabled}
          onClick={() => onExport("corrupted-jpeg")}
          title="Download the real mutated JPEG stream. Some apps may refuse or reinterpret it."
          className="min-w-0 flex-1 rounded border border-neutral-700 bg-transparent px-3 py-1.5 text-xs text-neutral-300 transition-colors hover:border-neutral-500 hover:text-neutral-100 disabled:cursor-not-allowed disabled:border-neutral-800 disabled:text-neutral-600 sm:flex-none"
        >
          {exportingFormat === "corrupted-jpeg"
            ? "Preparing JPEG…"
            : "Download corrupted JPG"}
        </button>

        <button
          type="button"
          data-testid={EXPORT_BUTTON_TEST_ID}
          disabled={exportDisabled || !decodable}
          onClick={() => onExport("safe-png")}
          title={
            decodable
              ? "Download a lossless snapshot that will look the same everywhere."
              : "Safe PNG is unavailable because the corrupted JPEG no longer decodes."
          }
          className="min-w-0 flex-1 rounded bg-brand-500 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-400 disabled:cursor-not-allowed disabled:bg-neutral-700 disabled:text-neutral-500 sm:flex-none"
        >
          {exportingFormat === "safe-png"
            ? "Preparing PNG…"
            : isRendering
              ? "Rendering preview…"
              : canExport
                ? "Download safe PNG"
                : "Fix failed step to export"}
        </button>
      </div>
    </section>
  );
};

export default ExportBar;
