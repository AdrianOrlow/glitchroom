import { fireEvent, render } from "@testing-library/react";
import Slider from "./Slider";
import { SLIDER_TEST_ID, SLIDER_VALUE_TEST_ID } from "./Slider.constants";

describe("<Slider />", () => {
  describe("when it is rendered with a value", () => {
    it("shows the value in the readout", () => {
      const { getByTestId } = render(
        <Slider
          label="Density"
          value={12}
          min={0}
          max={100}
          onChange={vi.fn()}
        />,
      );

      expect(getByTestId(SLIDER_VALUE_TEST_ID)).toHaveTextContent("12");
    });

    it("formats the readout to the requested precision with a unit", () => {
      const { getByTestId } = render(
        <Slider
          label="Density"
          value={0.125}
          min={0}
          max={1}
          step={0.001}
          precision={3}
          unit="%"
          onChange={vi.fn()}
        />,
      );

      expect(getByTestId(SLIDER_VALUE_TEST_ID)).toHaveTextContent("0.125 %");
    });

    it("renders the hint when one is given", () => {
      const { getByText } = render(
        <Slider
          label="Density"
          value={1}
          min={0}
          max={10}
          hint="Higher values smear the frame"
          onChange={vi.fn()}
        />,
      );

      expect(getByText("Higher values smear the frame")).toBeInTheDocument();
    });
  });

  describe("when the user drags it", () => {
    it("reports the new value as a number", () => {
      const handleChange = vi.fn();
      const { getByTestId } = render(
        <Slider
          label="Interval"
          value={4}
          min={0}
          max={64}
          onChange={handleChange}
        />,
      );

      fireEvent.change(getByTestId(SLIDER_TEST_ID), {
        target: { value: "16" },
      });

      expect(handleChange).toHaveBeenCalledWith(16);
    });
  });

  describe("when it is disabled", () => {
    it("does not accept input", () => {
      const { getByTestId } = render(
        <Slider
          label="Interval"
          value={4}
          min={0}
          max={64}
          disabled
          onChange={vi.fn()}
        />,
      );

      expect(getByTestId(SLIDER_TEST_ID)).toBeDisabled();
    });
  });
});
