import { useId } from "react";
import { SLIDER_TEST_ID, SLIDER_VALUE_TEST_ID } from "./Slider.constants";

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  precision?: number;
  hint?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

const Slider = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  precision = 0,
  hint,
  disabled = false,
  onChange,
}: Props) => {
  const id = useId();

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-xs font-medium text-neutral-400">
          {label}
        </label>
        <output
          htmlFor={id}
          data-testid={SLIDER_VALUE_TEST_ID}
          className="font-mono text-xs text-neutral-200 tabular-nums"
        >
          {value.toFixed(precision)}
          {unit ? ` ${unit}` : ""}
        </output>
      </div>

      <input
        id={id}
        type="range"
        data-testid={SLIDER_TEST_ID}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-[42px] w-full cursor-pointer appearance-none rounded-full bg-transparent accent-brand-500 disabled:cursor-not-allowed disabled:opacity-40"
      />

      {hint ? <p className="text-xs text-neutral-500">{hint}</p> : undefined}
    </div>
  );
};

export default Slider;
