import { fireEvent, render } from "@testing-library/react";
import Select from "./Select";
import { SELECT_TEST_ID } from "./Select.constants";

const stringOptions = [
  { value: "replace", label: "Replace" },
  { value: "xor", label: "XOR" },
  { value: "shift", label: "Shift" },
] as const;

const numberOptions = [
  { value: 0, label: "0 — linear" },
  { value: 11, label: "11 — DHT" },
] as const;

describe("<Select />", () => {
  describe("when it is rendered", () => {
    it("shows every option", () => {
      const { getByText } = render(
        <Select
          label="Mode"
          value="xor"
          options={stringOptions}
          onChange={vi.fn()}
        />,
      );

      for (const option of stringOptions) {
        expect(getByText(option.label)).toBeInTheDocument();
      }
    });

    it("marks the current value as selected", () => {
      const { getByTestId } = render(
        <Select
          label="Mode"
          value="shift"
          options={stringOptions}
          onChange={vi.fn()}
        />,
      );

      expect(getByTestId(SELECT_TEST_ID)).toHaveValue("shift");
    });
  });

  describe("when an option is unavailable", () => {
    it("renders it disabled", () => {
      const { getByRole } = render(
        <Select
          label="Format"
          value="safe"
          options={[
            { value: "safe", label: "Safe" },
            { value: "raw", label: "Raw", disabled: true },
          ]}
          onChange={vi.fn()}
        />,
      );

      expect(getByRole("option", { name: "Raw" })).toBeDisabled();
    });
  });

  describe("when a different option is picked", () => {
    it("reports the string value", () => {
      const handleChange = vi.fn();
      const { getByTestId } = render(
        <Select
          label="Mode"
          value="xor"
          options={stringOptions}
          onChange={handleChange}
        />,
      );

      fireEvent.change(getByTestId(SELECT_TEST_ID), {
        target: { value: "replace" },
      });

      expect(handleChange).toHaveBeenCalledWith("replace");
    });

    it("reports numeric values as numbers, not strings", () => {
      const handleChange = vi.fn();
      const { getByTestId } = render(
        <Select
          label="Demosaic"
          value={0}
          options={numberOptions}
          onChange={handleChange}
        />,
      );

      fireEvent.change(getByTestId(SELECT_TEST_ID), {
        target: { value: "11" },
      });

      expect(handleChange).toHaveBeenCalledWith(11);
    });
  });
});
