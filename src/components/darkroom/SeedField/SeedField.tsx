import { useId } from "react";
import Icon from "@/components/shared/Icon/Icon";
import {
  SEED_INPUT_TEST_ID,
  SEED_RANDOMIZE_TEST_ID,
} from "./SeedField.constants";

interface Props {
  seed: string;
  onChange: (seed: string) => void;
  onRandomize: () => void;
}

const SeedField = ({ seed, onChange, onRandomize }: Props) => {
  const id = useId();

  return (
    <section className="flex shrink-0 flex-col gap-3 rounded-2xl border border-neutral-800 bg-neutral-950/50 p-4">
      <label htmlFor={id} className="text-xs font-medium text-neutral-400">
        Seed
      </label>

      <div className="flex gap-2">
        <input
          id={id}
          data-testid={SEED_INPUT_TEST_ID}
          value={seed}
          aria-label="Seed"
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-1 border border-neutral-700 bg-neutral-950 font-mono text-sm text-neutral-100 focus:border-brand-500 focus:outline-none"
        />

        <button
          type="button"
          data-icon-button
          data-testid={SEED_RANDOMIZE_TEST_ID}
          onClick={onRandomize}
          title="Draw a new seed"
          aria-label="Draw a new seed"
          className="flex shrink-0 items-center justify-center border border-neutral-700 text-neutral-300 transition-colors hover:border-brand-500 hover:text-brand-400"
        >
          <Icon name="dice" className="size-5" />
        </button>
      </div>

      <p className="text-xs text-neutral-600">
        Every random decision comes from this. The same seed always gives the
        same bytes.
      </p>
    </section>
  );
};

export default SeedField;
