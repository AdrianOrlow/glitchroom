import { type ReactNode, useState } from "react";
import Icon from "@/components/shared/Icon/Icon";

interface Props {
  title: string;
  summary: string;
  children: ReactNode;
  defaultOpen?: boolean;
  testId?: string;
  highlighted?: boolean;
}

const CollapsibleCard = ({
  title,
  summary,
  children,
  defaultOpen = false,
  testId,
  highlighted = false,
}: Props) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <details
      data-testid={testId}
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      className={`group min-w-0 shrink-0 rounded-2xl border bg-neutral-950/50 transition-colors ${
        highlighted ? "border-brand-700/80" : "border-neutral-800"
      }`}
    >
      <summary
        className={`flex min-h-11 list-none items-center gap-2 rounded-t-2xl px-4 py-3 text-left [&::-webkit-details-marker]:hidden ${
          highlighted ? "bg-brand-950/15" : ""
        }`}
      >
        <span className="text-xs font-medium text-neutral-300">{title}</span>
        <span
          className={`ml-auto min-w-0 truncate text-[11px] ${
            highlighted ? "text-brand-300" : "text-neutral-500"
          }`}
        >
          {summary}
        </span>
        <Icon
          name="chevron-down"
          className="text-neutral-600 transition-transform group-open:rotate-180"
        />
      </summary>

      <div className="flex min-w-0 flex-col gap-3 border-t border-neutral-800 p-4">
        {children}
      </div>
    </details>
  );
};

export default CollapsibleCard;
