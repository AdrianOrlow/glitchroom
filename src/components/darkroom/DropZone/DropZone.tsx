import { useRef } from "react";
import { twMerge } from "tailwind-merge";
import { useFileDrop } from "@/utils/browser/useFileDrop";
import {
  DROP_ZONE_INPUT_TEST_ID,
  DROP_ZONE_TEST_ID,
} from "./DropZone.constants";

interface Props {
  onFile: (file: File) => void;
  accept: string;
  label: string;
  hint?: string;
  className?: string;
}

const DropZone = ({ onFile, accept, label, hint, className }: Props) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const { isDragging, dropProps } = useFileDrop(onFile);

  return (
    <div
      data-testid={DROP_ZONE_TEST_ID}
      {...dropProps}
      className={twMerge(
        "flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-6 text-center transition-colors",
        isDragging
          ? "border-brand-500 bg-brand-500/5"
          : "border-neutral-700 bg-neutral-900/50",
        className,
      )}
    >
      <p className="pointer-events-none text-sm text-neutral-300">{label}</p>
      {hint ? (
        <p className="pointer-events-none text-xs text-neutral-500">{hint}</p>
      ) : undefined}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="mt-2 border border-neutral-600 text-xs font-medium text-neutral-200 transition-colors hover:border-brand-500 hover:text-brand-400"
      >
        Choose a file
      </button>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        data-testid={DROP_ZONE_INPUT_TEST_ID}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];

          if (file) {
            onFile(file);
          }

          event.target.value = "";
        }}
      />
    </div>
  );
};

export default DropZone;
