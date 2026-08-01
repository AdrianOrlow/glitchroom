import { fireEvent, render } from "@testing-library/react";
import DropZone from "./DropZone";
import {
  DROP_ZONE_INPUT_TEST_ID,
  DROP_ZONE_TEST_ID,
} from "./DropZone.constants";

const buildFile = (name = "frame.jpg") =>
  new File([new Uint8Array([0xff, 0xd8])], name, { type: "image/jpeg" });

describe("<DropZone />", () => {
  describe("when a file is dropped on it", () => {
    it("reports the dropped file", () => {
      const handleFile = vi.fn();
      const file = buildFile();
      const { getByTestId } = render(
        <DropZone
          onFile={handleFile}
          accept="image/jpeg"
          label="Drop a JPEG"
        />,
      );

      fireEvent.drop(getByTestId(DROP_ZONE_TEST_ID), {
        dataTransfer: { files: [file] },
      });

      expect(handleFile).toHaveBeenCalledWith(file);
    });

    it("ignores a drop that carries no file", () => {
      const handleFile = vi.fn();
      const { getByTestId } = render(
        <DropZone
          onFile={handleFile}
          accept="image/jpeg"
          label="Drop a JPEG"
        />,
      );

      fireEvent.drop(getByTestId(DROP_ZONE_TEST_ID), {
        dataTransfer: { files: [] },
      });

      expect(handleFile).not.toHaveBeenCalled();
    });
  });

  describe("when a file is chosen through the input", () => {
    it("reports the chosen file", () => {
      const handleFile = vi.fn();
      const file = buildFile("другой.jpg");
      const { getByTestId } = render(
        <DropZone
          onFile={handleFile}
          accept="image/jpeg"
          label="Drop a JPEG"
        />,
      );

      fireEvent.change(getByTestId(DROP_ZONE_INPUT_TEST_ID), {
        target: { files: [file] },
      });

      expect(handleFile).toHaveBeenCalledWith(file);
    });
  });

  describe("when a file is dragged over it", () => {
    it("highlights the target and clears the highlight on leave", () => {
      const { getByTestId } = render(
        <DropZone onFile={vi.fn()} accept="image/jpeg" label="Drop a JPEG" />,
      );
      const zone = getByTestId(DROP_ZONE_TEST_ID);

      fireEvent.dragEnter(zone);
      expect(zone.className).toContain("border-brand-500");

      fireEvent.dragLeave(zone);
      expect(zone.className).not.toContain("border-brand-500");
    });
  });

  describe("when a hint is provided", () => {
    it("renders it", () => {
      const { getByText } = render(
        <DropZone
          onFile={vi.fn()}
          accept="image/jpeg"
          label="Drop a JPEG"
          hint="Nothing leaves your browser."
        />,
      );

      expect(getByText("Nothing leaves your browser.")).toBeInTheDocument();
    });
  });
});
