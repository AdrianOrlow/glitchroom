import { twMerge } from "tailwind-merge";
import { ICON_TEST_ID, ICONS } from "./Icon.constants";
import type { IconName } from "./Icon.types";

interface Props {
  name: IconName;
  className?: string;
}

const Icon = ({ name, className }: Props) => {
  const { paths, strokeWidth = 1.75 } = ICONS[name];

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      data-testid={ICON_TEST_ID}
      data-icon={name}
      className={twMerge("size-4 shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
};

export default Icon;
