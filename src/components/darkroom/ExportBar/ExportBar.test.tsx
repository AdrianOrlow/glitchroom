import { fireEvent, render } from "@testing-library/react";
import type { DarkroomSource } from "../DarkroomTool/utils/useDarkroomWorker";
import ExportBar, { formatBytes } from "./ExportBar";
import {
  EXPORT_BAR_TEST_ID,
  EXPORT_BUTTON_TEST_ID,
  EXPORT_CORRUPTED_BUTTON_TEST_ID,
  EXPORT_STATS_TEST_ID,
} from "./ExportBar.constants";

const source: DarkroomSource = {
  name: "frame.jpg",
  width: 4000,
  height: 3000,
  byteLength: 2_621_440,
  totalMcus: 93_750,
  mcusPerLine: 250,
  restartInterval: 0,
  baseline: true,
};

const renderBar = (overrides: Partial<Parameters<typeof ExportBar>[0]> = {}) =>
  render(
    <ExportBar
      source={source}
      decodable
      byteLength={2_700_000}
      durationMs={84.2}
      isRendering={false}
      canExport
      onExport={vi.fn()}
      {...overrides}
    />,
  );

describe("<ExportBar />", () => {
  describe("when no photograph is loaded", () => {
    it("renders nothing at all", () => {
      const { queryByTestId } = renderBar({ source: undefined });

      expect(queryByTestId(EXPORT_BAR_TEST_ID)).not.toBeInTheDocument();
    });
  });

  describe("when a photograph is loaded", () => {
    it("shows its name, dimensions and size", () => {
      const { getByTestId } = renderBar();
      const stats = getByTestId(EXPORT_STATS_TEST_ID);

      expect(stats).toHaveTextContent("frame.jpg");
      expect(stats).toHaveTextContent("4000×3000");
      expect(stats).toHaveTextContent("93750 MCU");
      expect(stats).toHaveTextContent("2.50 MB");
    });

    it("shows the produced size and how long the render took", () => {
      const { getByTestId } = renderBar();

      expect(getByTestId(EXPORT_STATS_TEST_ID)).toHaveTextContent(
        "2.57 MB · 84 ms",
      );
    });

    it("omits the output figures before the first render", () => {
      const { getByTestId } = renderBar({ byteLength: 0 });

      expect(getByTestId(EXPORT_STATS_TEST_ID)).not.toHaveTextContent("ms");
    });

    it("flags a progressive file, which cannot be restart-transcoded", () => {
      const { getByTestId } = renderBar({
        source: { ...source, baseline: false },
      });

      expect(getByTestId(EXPORT_STATS_TEST_ID)).toHaveTextContent(
        "progressive",
      );
    });
  });

  describe("when export is pressed", () => {
    it("downloads a safe PNG by default", () => {
      const onExport = vi.fn();
      const { getByTestId } = renderBar({ onExport });

      fireEvent.click(getByTestId(EXPORT_BUTTON_TEST_ID));

      expect(onExport).toHaveBeenCalledWith("safe-png");
    });

    it("offers the authentic corrupted JPEG as a secondary action", () => {
      const onExport = vi.fn();
      const { getByTestId } = renderBar({ onExport });

      fireEvent.click(getByTestId(EXPORT_CORRUPTED_BUTTON_TEST_ID));

      expect(onExport).toHaveBeenCalledWith("corrupted-jpeg");
    });

    it("is disabled while an export is running", () => {
      const { getByTestId } = renderBar({ exportingFormat: "safe-png" });

      expect(getByTestId(EXPORT_BUTTON_TEST_ID)).toBeDisabled();
      expect(getByTestId(EXPORT_CORRUPTED_BUTTON_TEST_ID)).toBeDisabled();
    });

    it("waits for the main preview before allowing an export", () => {
      const { getByTestId } = renderBar({ isRendering: true });

      expect(getByTestId(EXPORT_BUTTON_TEST_ID)).toBeDisabled();
      expect(getByTestId(EXPORT_BUTTON_TEST_ID)).toHaveTextContent(
        "Rendering preview",
      );
    });
  });

  describe("when the corrupted JPEG is undecodable", () => {
    it("keeps authentic bytes available and disables the safe PNG", () => {
      const { getByTestId } = renderBar({ decodable: false });

      expect(getByTestId(EXPORT_BUTTON_TEST_ID)).toBeDisabled();
      expect(getByTestId(EXPORT_CORRUPTED_BUTTON_TEST_ID)).toBeEnabled();
    });
  });

  describe("when a step failed", () => {
    it("holds back the export and says why", () => {
      const { getByTestId } = renderBar({ canExport: false });

      expect(getByTestId(EXPORT_BUTTON_TEST_ID)).toBeDisabled();
      expect(getByTestId(EXPORT_BUTTON_TEST_ID)).toHaveTextContent(
        "Fix failed step to export",
      );
    });
  });
});

describe("formatBytes", () => {
  describe("when the size crosses a unit boundary", () => {
    it("picks a readable unit", () => {
      expect(formatBytes(512)).toBe("512 B");
      expect(formatBytes(2048)).toBe("2.0 kB");
      expect(formatBytes(5_242_880)).toBe("5.00 MB");
    });
  });
});
