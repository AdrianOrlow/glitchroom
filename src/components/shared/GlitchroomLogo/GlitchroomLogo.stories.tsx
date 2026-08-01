import type { Meta, StoryObj } from "@storybook/react-vite";
import GlitchroomLogo from "./GlitchroomLogo";

const meta = {
  title: "shared/GlitchroomLogo",
  component: GlitchroomLogo,
  parameters: {
    backgrounds: { default: "dark" },
    layout: "centered",
  },
  tags: ["autodocs"],
} satisfies Meta<typeof GlitchroomLogo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
