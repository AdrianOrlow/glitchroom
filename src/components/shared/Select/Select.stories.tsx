import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import Select from "./Select";

const meta = {
  title: "shared/Select",
  component: Select,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  args: {
    label: "Mutation mode",
    value: "xor",
    options: [
      { value: "replace", label: "Replace" },
      { value: "xor", label: "XOR" },
      { value: "shift", label: "Shift" },
    ],
    onChange: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-72 bg-neutral-900 p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Select<string>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: {} };

export const WithHint: Story = {
  args: { hint: "XOR keeps the byte's magnitude roughly intact." },
};

export const Disabled: Story = { args: { disabled: true } };
