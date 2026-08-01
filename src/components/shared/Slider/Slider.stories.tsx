import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import Slider from "./Slider";

const meta = {
  title: "shared/Slider",
  component: Slider,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  args: {
    label: "Restart interval",
    value: 8,
    min: 0,
    max: 64,
    onChange: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-72 bg-neutral-900 p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: {} };

export const WithUnitAndHint: Story = {
  args: {
    unit: "MCU",
    hint: "0 strips restart markers entirely.",
  },
};

export const Fractional: Story = {
  args: {
    label: "Mutation density",
    value: 0.004,
    min: 0,
    max: 0.05,
    step: 0.0001,
    precision: 4,
  },
};

export const Disabled: Story = { args: { disabled: true } };
