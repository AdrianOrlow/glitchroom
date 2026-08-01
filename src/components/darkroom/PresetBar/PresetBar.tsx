import { useEffect, useRef, useState } from "react";
import Icon from "@/components/shared/Icon/Icon";
import type { Preset } from "@/types/pipeline";
import CollapsibleCard from "../CollapsibleCard/CollapsibleCard";
import type { ThumbnailState } from "../DarkroomTool/utils/useDarkroomWorker";
import {
  PRESET_BAR_TEST_ID,
  PRESET_CHANGE_TEST_ID,
  PRESET_DELETE_TEST_ID,
  PRESET_DESELECT_TEST_ID,
  PRESET_ERROR_TEST_ID,
  PRESET_MODIFIED_TEST_ID,
  PRESET_NAME_TEST_ID,
  PRESET_OVERWRITE_TEST_ID,
  PRESET_RESTORE_TEST_ID,
  PRESET_SAVE_OPEN_TEST_ID,
  PRESET_SAVE_TEST_ID,
  PRESET_THUMBNAIL_PREFIX,
} from "./PresetBar.constants";
import PresetBrowserModal from "./PresetBrowserModal/PresetBrowserModal";

interface Props {
  presets: Preset[];
  customPresetIds: string[];
  selectedPreset?: Preset;
  isPresetModified?: boolean;
  canSave?: boolean;
  thumbnails: Record<string, ThumbnailState | undefined>;
  errorMessage?: string;
  onApply: (preset: Preset) => void;
  onDeselect: () => void;
  onRestore: () => void;
  onSave: (name: string) => void;
  onOverwrite: () => void;
  onDelete: (preset: Preset) => void;
  onImport: (file: File) => void;
  onExport: (preset: Preset) => void;
}

export const presetThumbnailKey = (id: string): string =>
  `${PRESET_THUMBNAIL_PREFIX}${id}`;

const PresetBar = ({
  presets,
  customPresetIds,
  selectedPreset,
  isPresetModified = false,
  canSave = true,
  thumbnails,
  errorMessage,
  onApply,
  onDeselect,
  onRestore,
  onSave,
  onOverwrite,
  onDelete,
  onImport,
  onExport,
}: Props) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [presetName, setPresetName] = useState("");
  const [isBrowserOpen, setIsBrowserOpen] = useState(false);
  const [isNaming, setIsNaming] = useState(false);

  useEffect(() => {
    setPresetName(
      isPresetModified ? `${selectedPreset?.name ?? "Preset"} edited` : "",
    );
    setIsNaming(false);
  }, [isPresetModified, selectedPreset]);

  const summary = selectedPreset
    ? `${selectedPreset.name}${isPresetModified ? " · modified" : ""}`
    : "None selected";
  const canSaveCurrent =
    canSave && (selectedPreset === undefined || isPresetModified);
  const isCustomSelected =
    selectedPreset !== undefined && customPresetIds.includes(selectedPreset.id);

  return (
    <CollapsibleCard
      testId={PRESET_BAR_TEST_ID}
      title="Presets"
      summary={summary}
      highlighted={selectedPreset !== undefined}
    >
      <div className="flex flex-col gap-3">
        {selectedPreset ? (
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-neutral-100">
                {selectedPreset.name}
              </p>
              <p className="mt-0.5 text-xs text-neutral-500">
                {isPresetModified
                  ? isCustomSelected
                    ? "Modified — overwrite it or save as new"
                    : "Modified — save as a new preset"
                  : "Preset applied"}
              </p>
              {isPresetModified ? (
                <span
                  data-testid={PRESET_MODIFIED_TEST_ID}
                  className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-brand-400"
                >
                  <span className="size-1.5 rounded-full bg-brand-400" />
                  Modified
                </span>
              ) : undefined}
            </div>

            {isPresetModified ? (
              <button
                type="button"
                data-icon-button
                data-testid={PRESET_RESTORE_TEST_ID}
                aria-label="Restore original preset"
                title="Restore original preset"
                onClick={onRestore}
                className="flex shrink-0 items-center justify-center border border-neutral-700 text-neutral-300 transition-colors hover:border-brand-500 hover:text-brand-400"
              >
                <Icon name="restore" className="size-5" />
              </button>
            ) : undefined}

            {isCustomSelected ? (
              <button
                type="button"
                data-icon-button
                data-testid={PRESET_DELETE_TEST_ID}
                aria-label={`Delete ${selectedPreset.name}`}
                title={`Delete ${selectedPreset.name}`}
                onClick={() => onDelete(selectedPreset)}
                className="flex shrink-0 items-center justify-center border border-neutral-700 text-neutral-500 transition-colors hover:border-red-700 hover:text-red-400"
              >
                <Icon name="trash" className="size-5" />
              </button>
            ) : undefined}
          </div>
        ) : undefined}

        {isPresetModified && isCustomSelected ? (
          <button
            type="button"
            data-testid={PRESET_OVERWRITE_TEST_ID}
            onClick={onOverwrite}
            className="w-full bg-brand-500 text-xs font-medium text-white transition-colors hover:bg-brand-400"
          >
            Overwrite {selectedPreset.name}
          </button>
        ) : undefined}

        <div
          className={`grid gap-2 ${selectedPreset ? "grid-cols-2" : "grid-cols-1"}`}
        >
          <button
            type="button"
            data-testid={PRESET_CHANGE_TEST_ID}
            onClick={() => setIsBrowserOpen(true)}
            className="border border-neutral-700 text-xs text-neutral-200 transition-colors hover:border-brand-500 hover:text-brand-400"
          >
            {selectedPreset
              ? "Choose another"
              : `Browse ${presets.length} presets`}
          </button>

          {selectedPreset ? (
            <button
              type="button"
              data-testid={PRESET_DESELECT_TEST_ID}
              onClick={onDeselect}
              title="Deselect preset and reset pipeline"
              className="border border-neutral-800 text-xs text-neutral-500 transition-colors hover:border-red-800 hover:text-red-300"
            >
              Deselect &amp; reset
            </button>
          ) : undefined}
        </div>

        {canSaveCurrent && !isNaming ? (
          <button
            type="button"
            data-testid={PRESET_SAVE_OPEN_TEST_ID}
            onClick={() => setIsNaming(true)}
            className={`w-full border text-xs transition-colors ${
              isPresetModified
                ? "border-brand-700/80 bg-brand-950/20 text-brand-300 hover:border-brand-500 hover:bg-brand-950/35"
                : "border-neutral-800 text-neutral-500 hover:border-neutral-700 hover:bg-neutral-900 hover:text-neutral-200"
            }`}
          >
            {isPresetModified
              ? "Save modified settings as a new preset"
              : "Save current pipeline as a preset"}
          </button>
        ) : undefined}

        {canSaveCurrent && isNaming ? (
          <form
            className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-950/50 p-3"
            onSubmit={(event) => {
              event.preventDefault();
              onSave(presetName);
            }}
          >
            <input
              data-testid={PRESET_NAME_TEST_ID}
              value={presetName}
              onChange={(event) => setPresetName(event.target.value)}
              placeholder="Name this preset"
              aria-label="Preset name"
              autoFocus
              className="min-w-0 border border-neutral-700 bg-neutral-950 text-xs text-neutral-200 placeholder:text-neutral-600 focus:border-brand-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsNaming(false)}
                className="text-[11px] font-medium text-neutral-500 transition-colors hover:text-neutral-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid={PRESET_SAVE_TEST_ID}
                className="bg-brand-500 text-[11px] font-medium text-white transition-colors hover:bg-brand-400"
              >
                Save preset
              </button>
            </div>
          </form>
        ) : undefined}

        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];

            if (file) {
              onImport(file);
            }

            event.target.value = "";
          }}
        />

        {errorMessage ? (
          <p
            data-testid={PRESET_ERROR_TEST_ID}
            className="rounded-lg bg-red-950/40 px-3 py-2 text-xs text-red-300"
          >
            {errorMessage}
          </p>
        ) : undefined}
      </div>

      {isBrowserOpen ? (
        <PresetBrowserModal
          presets={presets}
          customPresetIds={customPresetIds}
          selectedPreset={selectedPreset}
          thumbnails={thumbnails}
          onApply={(preset) => {
            onApply(preset);
            setIsBrowserOpen(false);
          }}
          onDelete={onDelete}
          onImport={() => inputRef.current?.click()}
          onExport={onExport}
          onClose={() => setIsBrowserOpen(false)}
        />
      ) : undefined}
    </CollapsibleCard>
  );
};

export default PresetBar;
