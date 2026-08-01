import { fireEvent, render } from "@testing-library/react";
import { PREVIEW_TOOLTIP_TEST_ID } from "@/components/darkroom/PreviewTooltip/PreviewTooltip.constants";
import { THUMBNAIL_FAILED_TEST_ID } from "@/components/shared/Thumbnail/Thumbnail.constants";
import type { Preset } from "@/types/pipeline";
import PresetBar, { presetThumbnailKey } from "./PresetBar";
import {
  PRESET_CHANGE_TEST_ID,
  PRESET_DELETE_TEST_ID,
  PRESET_DESELECT_TEST_ID,
  PRESET_EMPTY_TEST_ID,
  PRESET_ERROR_TEST_ID,
  PRESET_EXPORT_TEST_ID,
  PRESET_MODIFIED_TEST_ID,
  PRESET_NAME_TEST_ID,
  PRESET_OPTION_TEST_ID,
  PRESET_OVERWRITE_TEST_ID,
  PRESET_RESTORE_TEST_ID,
  PRESET_SAVE_OPEN_TEST_ID,
  PRESET_SAVE_TEST_ID,
} from "./PresetBar.constants";

const buildPreset = (id: string, description?: string): Preset => ({
  id,
  name: `Preset ${id}`,
  description,
  pipeline: {
    version: 2,
    seed: id,
    source: "jpeg",
    demosaic: 3,
    steps: [],
  },
});

const presets = [
  buildPreset("alpha", "Tight bands from a short interval."),
  buildPreset("beta"),
];

const renderBar = (overrides: Partial<Parameters<typeof PresetBar>[0]> = {}) =>
  render(
    <PresetBar
      presets={presets}
      customPresetIds={[]}
      thumbnails={{}}
      onApply={vi.fn()}
      onDeselect={vi.fn()}
      onRestore={vi.fn()}
      onSave={vi.fn()}
      onOverwrite={vi.fn()}
      onDelete={vi.fn()}
      onImport={vi.fn()}
      onExport={vi.fn()}
      {...overrides}
    />,
  );

const openBrowser = (getByTestId: (testId: string) => HTMLElement) => {
  fireEvent.click(getByTestId(PRESET_CHANGE_TEST_ID));
};

describe("<PresetBar />", () => {
  describe("when presets are available", () => {
    it("offers one option per preset", () => {
      const { getAllByTestId, getByTestId } = renderBar();
      openBrowser(getByTestId);
      const options = getAllByTestId(PRESET_OPTION_TEST_ID);

      expect(options).toHaveLength(2);
      expect(options[0]).toHaveTextContent("Preset alpha");
    });

    it("carries the description as the option's tooltip", () => {
      const { getAllByTestId, getByTestId } = renderBar();
      openBrowser(getByTestId);

      expect(getAllByTestId(PRESET_OPTION_TEST_ID)[0]).toHaveAttribute(
        "title",
        "Tight bands from a short interval.",
      );
    });

    it("provides a larger hover preview for every preset", () => {
      const { getAllByTestId, getByTestId, queryByTestId } = renderBar();
      openBrowser(getByTestId);
      const options = getAllByTestId(PRESET_OPTION_TEST_ID);

      for (const option of options) {
        fireEvent.pointerEnter(option.parentElement!);
        expect(getByTestId(PREVIEW_TOOLTIP_TEST_ID)).toBeInTheDocument();
        fireEvent.pointerLeave(option.parentElement!);
        expect(queryByTestId(PREVIEW_TOOLTIP_TEST_ID)).not.toBeInTheDocument();
      }
    });
  });

  describe("when a preset is chosen", () => {
    it("applies it", () => {
      const onApply = vi.fn();
      const { getAllByTestId, getByTestId } = renderBar({ onApply });
      openBrowser(getByTestId);

      fireEvent.click(getAllByTestId(PRESET_OPTION_TEST_ID)[0]);

      expect(onApply).toHaveBeenCalledWith(presets[0]);
    });

    it("collapses the choices to a compact selected state", () => {
      const { getByTestId, queryAllByTestId } = renderBar({
        selectedPreset: presets[0],
      });

      expect(queryAllByTestId(PRESET_OPTION_TEST_ID)).toHaveLength(0);
      expect(getByTestId(PRESET_CHANGE_TEST_ID)).toBeInTheDocument();
    });

    it("keeps the current preset selected while browsing alternatives", () => {
      const { getByTestId, getAllByTestId } = renderBar({
        selectedPreset: presets[0],
      });

      fireEvent.click(getByTestId(PRESET_CHANGE_TEST_ID));

      expect(getAllByTestId(PRESET_OPTION_TEST_ID)[0]).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(getAllByTestId(PRESET_OPTION_TEST_ID)[0]).toHaveTextContent(
        "Selected",
      );
    });

    it("does not offer to save an identical copy", () => {
      const { queryByTestId } = renderBar({ selectedPreset: presets[0] });

      expect(queryByTestId(PRESET_SAVE_TEST_ID)).not.toBeInTheDocument();
      expect(queryByTestId(PRESET_NAME_TEST_ID)).not.toBeInTheDocument();
    });

    it("allows it to be deselected and the pipeline to be reset", () => {
      const onDeselect = vi.fn();
      const { getByTestId } = renderBar({
        selectedPreset: presets[0],
        onDeselect,
      });

      fireEvent.click(getByTestId(PRESET_DESELECT_TEST_ID));

      expect(onDeselect).toHaveBeenCalledTimes(1);
    });
  });

  describe("when the selected preset has been edited", () => {
    it("marks it as modified and suggests a new name", () => {
      const { getByTestId } = renderBar({
        selectedPreset: presets[0],
        isPresetModified: true,
      });

      expect(getByTestId(PRESET_MODIFIED_TEST_ID)).toBeInTheDocument();
      fireEvent.click(getByTestId(PRESET_SAVE_OPEN_TEST_ID));
      expect(getByTestId(PRESET_NAME_TEST_ID)).toHaveValue(
        "Preset alpha edited",
      );
    });

    it("allows its original pipeline to be restored", () => {
      const onRestore = vi.fn();
      const { getByTestId } = renderBar({
        selectedPreset: presets[0],
        isPresetModified: true,
        onRestore,
      });

      fireEvent.click(getByTestId(PRESET_RESTORE_TEST_ID));

      expect(onRestore).toHaveBeenCalledTimes(1);
    });
  });

  describe("when the current pipeline is saved", () => {
    it("passes its chosen name up", () => {
      const onSave = vi.fn();
      const { getByTestId } = renderBar({ onSave });

      fireEvent.click(getByTestId(PRESET_SAVE_OPEN_TEST_ID));
      fireEvent.change(getByTestId(PRESET_NAME_TEST_ID), {
        target: { value: "My preset" },
      });
      fireEvent.click(getByTestId(PRESET_SAVE_TEST_ID));

      expect(onSave).toHaveBeenCalledWith("My preset");
    });

    it("hides naming and saving when the pipeline is empty", () => {
      const { queryByTestId } = renderBar({ canSave: false });

      expect(queryByTestId(PRESET_NAME_TEST_ID)).not.toBeInTheDocument();
      expect(queryByTestId(PRESET_SAVE_TEST_ID)).not.toBeInTheDocument();
    });
  });

  describe("when a custom preset is shown", () => {
    it("allows it to be deleted", () => {
      const onDelete = vi.fn();
      const { getByTestId } = renderBar({
        selectedPreset: presets[0],
        customPresetIds: [presets[0].id],
        onDelete,
      });

      fireEvent.click(getByTestId(PRESET_DELETE_TEST_ID));

      expect(onDelete).toHaveBeenCalledWith(presets[0]);
    });

    it("allows a modified custom preset to be overwritten", () => {
      const onOverwrite = vi.fn();
      const { getByTestId } = renderBar({
        selectedPreset: presets[0],
        customPresetIds: [presets[0].id],
        isPresetModified: true,
        onOverwrite,
      });

      fireEvent.click(getByTestId(PRESET_OVERWRITE_TEST_ID));

      expect(onOverwrite).toHaveBeenCalledTimes(1);
    });
  });

  describe("when previews are still rendering", () => {
    it("keeps every option available while its shimmer is active", () => {
      const { getAllByTestId, getByTestId } = renderBar();
      openBrowser(getByTestId);

      expect(getAllByTestId(PRESET_OPTION_TEST_ID)).toHaveLength(2);
    });
  });

  describe("when a preview could not be decoded", () => {
    it("says so on that preset only", () => {
      const { getAllByTestId, getByTestId } = renderBar({
        thumbnails: {
          [presetThumbnailKey("alpha")]: {
            bitmap: undefined,
            decodable: false,
          },
        },
      });

      openBrowser(getByTestId);

      fireEvent.pointerEnter(
        getAllByTestId(PRESET_OPTION_TEST_ID)[0].parentElement!,
      );

      expect(getAllByTestId(THUMBNAIL_FAILED_TEST_ID)).toHaveLength(2);
    });
  });

  describe("when there are no presets", () => {
    it("says so rather than showing an empty grid", () => {
      const { getByTestId, queryAllByTestId } = renderBar({ presets: [] });

      openBrowser(getByTestId);

      expect(getByTestId(PRESET_EMPTY_TEST_ID)).toBeInTheDocument();
      expect(queryAllByTestId(PRESET_OPTION_TEST_ID)).toHaveLength(0);
    });
  });

  describe("when export is pressed", () => {
    it("exports the preset whose card owns the action", () => {
      const onExport = vi.fn();
      const { getAllByTestId, getByTestId } = renderBar({ onExport });

      openBrowser(getByTestId);
      const exportButtons = getAllByTestId(PRESET_EXPORT_TEST_ID);
      fireEvent.click(exportButtons[0]);

      expect(exportButtons).toHaveLength(presets.length);
      expect(onExport).toHaveBeenCalledWith(presets[0]);
    });
  });

  describe("when a preset file is imported", () => {
    it("passes the file up", () => {
      const onImport = vi.fn();
      const file = new File(["{}"], "mine.json", { type: "application/json" });
      const { container } = renderBar({ onImport });

      const input = container.querySelector('input[type="file"]');
      fireEvent.change(input as HTMLInputElement, {
        target: { files: [file] },
      });

      expect(onImport).toHaveBeenCalledWith(file);
    });
  });

  describe("when an import failed", () => {
    it("shows the reason", () => {
      const { getByTestId } = renderBar({
        errorMessage: "That file is not a glitchroom preset.",
      });

      expect(getByTestId(PRESET_ERROR_TEST_ID)).toHaveTextContent(
        "That file is not a glitchroom preset.",
      );
    });
  });
});
