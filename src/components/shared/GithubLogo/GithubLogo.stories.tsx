import type { Meta, StoryObj } from "@storybook/react-vite";
import GithubLogo from "./GithubLogo";

const meta = {
  title: "shared/GithubLogo",
  component: GithubLogo,
  parameters: {
    backgrounds: { default: "dark" },
    layout: "centered",
  },
  tags: ["autodocs"],
  args: { className: "text-white" },
} satisfies Meta<typeof GithubLogo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Muted: Story = {
  args: { className: "size-8 text-neutral-400" },
};
