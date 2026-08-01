import type { Meta, StoryObj } from "@storybook/react-vite";
import OrlowLogo from "./OrlowLogo";

const meta = {
  title: "shared/OrlowLogo",
  component: OrlowLogo,
  parameters: {
    backgrounds: { default: "dark" },
    layout: "centered",
  },
  tags: ["autodocs"],
  args: { className: "text-white" },
} satisfies Meta<typeof OrlowLogo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
