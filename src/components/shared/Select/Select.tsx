import { useId } from "react";
import { twMerge } from "tailwind-merge";
import { SELECT_TEST_ID } from "./Select.constants";

export interface SelectOption<TValue extends string | number> {
  value: TValue;
  label: string;
  disabled?: boolean;
}

interface Props<TValue extends string | number> {
  label: string;
  value: TValue;
  options: readonly SelectOption<TValue>[];
  hint?: string;
  title?: string;
  hideLabel?: boolean;
  className?: string;
  disabled?: boolean;
  onChange: (value: TValue) => void;
}

const Select = <TValue extends string | number>({
  label,
  value,
  options,
  hint,
  title,
  hideLabel = false,
  className,
  disabled = false,
  onChange,
}: Props<TValue>) => {
  const id = useId();

  return (
    <div className={twMerge("flex min-w-0 flex-col gap-1", className)}>
      <label
        htmlFor={id}
        className={twMerge(
          "text-xs font-medium text-neutral-400",
          hideLabel ? "sr-only" : undefined,
        )}
      >
        {label}
      </label>

      <select
        id={id}
        data-testid={SELECT_TEST_ID}
        value={String(value)}
        disabled={disabled}
        aria-label={label}
        title={title}
        onChange={(event) => {
          const selected = options.find(
            (option) => String(option.value) === event.target.value,
          );

          if (selected !== undefined) {
            onChange(selected.value);
          }
        }}
        className="h-[42px] w-full min-w-0 rounded-full border border-neutral-700 bg-neutral-900 px-3 text-sm text-neutral-100 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {options.map((option) => (
          <option
            key={String(option.value)}
            value={String(option.value)}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>

      {hint ? <p className="text-xs text-neutral-500">{hint}</p> : undefined}
    </div>
  );
};

export default Select;
