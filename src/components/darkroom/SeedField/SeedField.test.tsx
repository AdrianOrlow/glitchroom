import { fireEvent, render } from "@testing-library/react";
import SeedField from "./SeedField";
import {
  SEED_INPUT_TEST_ID,
  SEED_RANDOMIZE_TEST_ID,
} from "./SeedField.constants";

describe("<SeedField />", () => {
  describe("when the seed is edited", () => {
    it("reports the new value", () => {
      const onChange = vi.fn();
      const { getByTestId } = render(
        <SeedField
          seed="amber-tide-7"
          onChange={onChange}
          onRandomize={vi.fn()}
        />,
      );

      fireEvent.change(getByTestId(SEED_INPUT_TEST_ID), {
        target: { value: "silver-wash-3" },
      });

      expect(onChange).toHaveBeenCalledWith("silver-wash-3");
    });

    it("shows the current seed", () => {
      const { getByTestId } = render(
        <SeedField
          seed="amber-tide-7"
          onChange={vi.fn()}
          onRandomize={vi.fn()}
        />,
      );

      expect(getByTestId(SEED_INPUT_TEST_ID)).toHaveValue("amber-tide-7");
    });
  });

  describe("when a new seed is drawn", () => {
    it("calls the randomise handler", () => {
      const onRandomize = vi.fn();
      const { getByTestId } = render(
        <SeedField
          seed="amber-tide-7"
          onChange={vi.fn()}
          onRandomize={onRandomize}
        />,
      );

      fireEvent.click(getByTestId(SEED_RANDOMIZE_TEST_ID));

      expect(onRandomize).toHaveBeenCalledTimes(1);
    });

    it("labels the control for assistive technology", () => {
      const { getByLabelText } = render(
        <SeedField
          seed="amber-tide-7"
          onChange={vi.fn()}
          onRandomize={vi.fn()}
        />,
      );

      expect(getByLabelText("Draw a new seed")).toBeInTheDocument();
    });
  });
});
