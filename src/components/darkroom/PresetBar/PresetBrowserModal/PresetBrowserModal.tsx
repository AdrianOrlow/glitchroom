import { useEffect } from "react";
import { createPortal } from "react-dom";
import PreviewTooltip from "@/components/darkroom/PreviewTooltip/PreviewTooltip";
import Icon from "@/components/shared/Icon/Icon";
import Thumbnail from "@/components/shared/Thumbnail/Thumbnail";
import type { Preset } from "@/types/pipeline";
import type { ThumbnailState } from "../../DarkroomTool/utils/useDarkroomWorker";
import {
  PRESET_BROWSER_TEST_ID,
  PRESET_DELETE_TEST_ID,
  PRESET_EMPTY_TEST_ID,
  PRESET_EXPORT_TEST_ID,
  PRESET_IMPORT_TEST_ID,
  PRESET_OPTION_TEST_ID,
  PRESET_THUMBNAIL_PREFIX,
} from "../PresetBar.constants";

interface Props {
  presets: Preset[];
  customPresetIds: string[];
  selectedPreset?: Preset;
  thumbnails: Record<string, ThumbnailState | undefined>;
  onApply: (preset: Preset) => void;
  onDelete: (preset: Preset) => void;
  onImport: () => void;
  onExport: (preset: Preset) => void;
  onClose: () => void;
}

const PresetBrowserModal = ({
  presets,
  customPresetIds,
  selectedPreset,
  thumbnails,
  onApply,
  onDelete,
  onImport,
  onExport,
  onClose,
}: Props) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      data-testid={PRESET_BROWSER_TEST_ID}
      className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="preset-browser-title"
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-neutral-700 bg-neutral-950 shadow-2xl shadow-black"
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-neutral-800 px-4 py-3">
          <div>
            <h2
              id="preset-browser-title"
              className="text-sm font-semibold text-neutral-100"
            >
              Choose preset
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              {presets.length} available for the current engine
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              data-testid={PRESET_IMPORT_TEST_ID}
              onClick={onImport}
              className="inline-flex items-center gap-2 border border-neutral-700 text-[11px] font-medium text-neutral-300 transition-colors hover:border-brand-500 hover:text-brand-400"
            >
              <Icon name="upload" />
              Import
            </button>
            <button
              type="button"
              data-icon-button
              aria-label="Close preset browser"
              title="Close preset browser"
              onClick={onClose}
              className="flex items-center justify-center text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-neutral-100"
            >
              <Icon name="close" className="size-5" />
            </button>
          </div>
        </header>

        <div className="darkroom-scrollbar min-h-0 overflow-y-auto p-4">
          {presets.length === 0 ? (
            <p
              data-testid={PRESET_EMPTY_TEST_ID}
              className="rounded-xl border border-dashed border-neutral-800 px-4 py-12 text-center text-sm text-neutral-500"
            >
              No presets available for this engine.
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {presets.map((preset) => {
                const thumbnail =
                  thumbnails[`${PRESET_THUMBNAIL_PREFIX}${preset.id}`];
                const isSelected = selectedPreset?.id === preset.id;

                return (
                  <li key={preset.id} className="group relative min-w-0">
                    <button
                      type="button"
                      data-control-size="auto"
                      data-testid={PRESET_OPTION_TEST_ID}
                      data-preset={preset.id}
                      aria-pressed={isSelected}
                      title={preset.description}
                      onClick={() => onApply(preset)}
                      className={`flex h-full w-full flex-col gap-2 rounded-xl border p-3 text-left transition-colors ${
                        isSelected
                          ? "border-brand-500 bg-brand-950/20"
                          : "border-neutral-800 bg-neutral-900/40 hover:border-neutral-600"
                      }`}
                    >
                      <div className="w-full overflow-hidden rounded-lg bg-black">
                        <Thumbnail
                          bitmap={thumbnail?.bitmap}
                          decodable={thumbnail?.decodable ?? true}
                          isPending={thumbnail === undefined}
                        />
                      </div>
                      <span className="flex w-full items-center justify-between gap-2 px-0.5 text-xs font-medium text-neutral-200">
                        <span className="truncate">{preset.name}</span>
                        {isSelected ? (
                          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-brand-400">
                            <Icon name="check" className="size-3.5" />
                            Selected
                          </span>
                        ) : undefined}
                      </span>
                    </button>
                    <PreviewTooltip thumbnail={thumbnail} label={preset.name} />
                    <div className="absolute right-2 top-2 flex items-center gap-1">
                      <button
                        type="button"
                        data-icon-button
                        data-testid={PRESET_EXPORT_TEST_ID}
                        aria-label={`Export ${preset.name}`}
                        title={`Export ${preset.name}`}
                        onClick={() => onExport(preset)}
                        className="flex items-center justify-center rounded-full border border-neutral-700 bg-neutral-950/80 text-neutral-300 backdrop-blur-sm transition-colors hover:border-brand-500 hover:text-brand-400"
                      >
                        <Icon name="download" className="size-5" />
                      </button>
                      {customPresetIds.includes(preset.id) ? (
                        <button
                          type="button"
                          data-icon-button
                          data-testid={PRESET_DELETE_TEST_ID}
                          aria-label={`Delete ${preset.name}`}
                          title={`Delete ${preset.name}`}
                          onClick={() => onDelete(preset)}
                          className="flex items-center justify-center rounded-full border border-red-900/70 bg-neutral-950/80 text-red-400 backdrop-blur-sm transition-colors hover:border-red-600 hover:text-red-300"
                        >
                          <Icon name="trash" className="size-5" />
                        </button>
                      ) : undefined}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
};

export default PresetBrowserModal;
