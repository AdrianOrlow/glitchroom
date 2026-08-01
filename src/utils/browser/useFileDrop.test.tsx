import { fireEvent, render } from "@testing-library/react";
import { useFileDrop } from "./useFileDrop";

const TARGET_TEST_ID = "target";
const CHILD_TEST_ID = "child";
const STATE_TEST_ID = "state";

const Harness = ({ onFile }: { onFile: (file: File) => void }) => {
  const { isDragging, dropProps } = useFileDrop(onFile);

  return (
    <div data-testid={TARGET_TEST_ID} {...dropProps}>
      <span data-testid={CHILD_TEST_ID}>child</span>
      <span data-testid={STATE_TEST_ID}>{isDragging ? "over" : "away"}</span>
    </div>
  );
};

const buildFile = () =>
  new File([new Uint8Array([0xff, 0xd8])], "frame.jpg", {
    type: "image/jpeg",
  });

describe("useFileDrop", () => {
  describe("when a drag enters the target", () => {
    it("reports the drag", () => {
      const { getByTestId } = render(<Harness onFile={vi.fn()} />);

      fireEvent.dragEnter(getByTestId(TARGET_TEST_ID));

      expect(getByTestId(STATE_TEST_ID)).toHaveTextContent("over");
    });
  });

  describe("when the drag crosses onto a child", () => {
    it("stays reported as over, rather than flickering off", () => {
      const { getByTestId } = render(<Harness onFile={vi.fn()} />);
      const target = getByTestId(TARGET_TEST_ID);

      fireEvent.dragEnter(target);
      fireEvent.dragEnter(getByTestId(CHILD_TEST_ID));
      fireEvent.dragLeave(target);

      expect(getByTestId(STATE_TEST_ID)).toHaveTextContent("over");
    });

    it("clears once the drag leaves everything it entered", () => {
      const { getByTestId } = render(<Harness onFile={vi.fn()} />);
      const target = getByTestId(TARGET_TEST_ID);
      const child = getByTestId(CHILD_TEST_ID);

      fireEvent.dragEnter(target);
      fireEvent.dragEnter(child);
      fireEvent.dragLeave(child);
      fireEvent.dragLeave(target);

      expect(getByTestId(STATE_TEST_ID)).toHaveTextContent("away");
    });

    it("survives more leaves than enters without sticking", () => {
      const { getByTestId } = render(<Harness onFile={vi.fn()} />);
      const target = getByTestId(TARGET_TEST_ID);

      fireEvent.dragEnter(target);
      fireEvent.dragLeave(target);
      fireEvent.dragLeave(target);
      fireEvent.dragEnter(target);

      expect(getByTestId(STATE_TEST_ID)).toHaveTextContent("over");
    });
  });

  describe("when a file is dropped", () => {
    it("reports the file and clears the drag state", () => {
      const onFile = vi.fn();
      const file = buildFile();
      const { getByTestId } = render(<Harness onFile={onFile} />);
      const target = getByTestId(TARGET_TEST_ID);

      fireEvent.dragEnter(target);
      fireEvent.drop(target, { dataTransfer: { files: [file] } });

      expect(onFile).toHaveBeenCalledWith(file);
      expect(getByTestId(STATE_TEST_ID)).toHaveTextContent("away");
    });

    it("clears the drag state even when the drop carried nothing", () => {
      const onFile = vi.fn();
      const { getByTestId } = render(<Harness onFile={onFile} />);
      const target = getByTestId(TARGET_TEST_ID);

      fireEvent.dragEnter(target);
      fireEvent.dragEnter(getByTestId(CHILD_TEST_ID));
      fireEvent.drop(target, { dataTransfer: { files: [] } });

      expect(onFile).not.toHaveBeenCalled();
      expect(getByTestId(STATE_TEST_ID)).toHaveTextContent("away");
    });
  });
});
