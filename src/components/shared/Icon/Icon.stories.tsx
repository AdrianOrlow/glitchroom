import type { Meta, StoryObj } from "@storybook/react-vite";

import Icon from "./Icon";
import { ICONS } from "./Icon.constants";
import type { IconName } from "./Icon.types";

const meta = {
  title: "shared/Icon",
  component: Icon,
  parameters: {
    layout: "centered",
  },
  argTypes: {
    name: { control: "select", options: Object.keys(ICONS) },
  },
  tags: ["autodocs"],
  args: { name: "shuffle", className: "size-6 text-neutral-100" },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Single: Story = {
  args: {},
};

export const EverySet: Story = {
  render: () => (
    <ul className="grid grid-cols-4 gap-4 text-neutral-100">
      {(Object.keys(ICONS) as IconName[]).map((name) => (
        <li key={name} className="flex flex-col items-center gap-2">
          <Icon name={name} className="size-6" />
          <span className="text-xs text-neutral-400">{name}</span>
        </li>
      ))}
    </ul>
  ),
};
