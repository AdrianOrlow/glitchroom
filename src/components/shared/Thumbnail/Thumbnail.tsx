import { useEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";
import {
  THUMBNAIL_FAILED_TEST_ID,
  THUMBNAIL_RENDERING_GLOW_TEST_ID,
  THUMBNAIL_TEST_ID,
} from "./Thumbnail.constants";

interface Props {
  bitmap: ImageBitmap | undefined;
  decodable?: boolean;
  isPending?: boolean;
  className?: string;
}

const Thumbnail = ({
  bitmap,
  decodable = true,
  isPending = false,
  className,
}: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (canvas === null) {
      return;
    }

    const context = canvas.getContext("2d");

    if (context === null) {
      return;
    }

    if (bitmap === undefined) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    canvas.width = bitmap.width;
    canvas.height = bitmap.height;

    context.drawImage(bitmap, 0, 0);
  }, [bitmap]);

  return (
    <div
      className={twMerge(
        "relative flex aspect-4/3 items-center justify-center overflow-hidden rounded-lg bg-neutral-950",
        className,
      )}
    >
      <canvas
        ref={canvasRef}
        data-testid={THUMBNAIL_TEST_ID}
        className="max-h-full max-w-full object-contain"
      />

      <div
        data-testid={THUMBNAIL_RENDERING_GLOW_TEST_ID}
        aria-hidden="true"
        data-active={isPending}
        className="image-render-shimmer pointer-events-none absolute inset-0 overflow-hidden bg-brand-100/[0.025]"
      >
        <div className="image-render-shimmer__glow absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-brand-100/20 to-transparent blur-xl" />
      </div>

      {!isPending && !decodable ? (
        <span
          data-testid={THUMBNAIL_FAILED_TEST_ID}
          className="absolute px-1 text-center text-[10px] font-medium text-brand-600"
        >
          undecodable
        </span>
      ) : undefined}
    </div>
  );
};

export default Thumbnail;
