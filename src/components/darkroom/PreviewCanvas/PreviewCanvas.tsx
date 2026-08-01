import { useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import Icon from "@/components/shared/Icon/Icon";
import type { Mask } from "@/types/mask";
import { useFileDrop } from "@/utils/browser/useFileDrop";
import {
  MIN_MASK_EXTENT,
  PREVIEW_CANVAS_TEST_ID,
  PREVIEW_COMPARE_TEST_ID,
  PREVIEW_DROP_HINT_TEST_ID,
  PREVIEW_MASK_HINT_TEST_ID,
  PREVIEW_MASK_TEST_ID,
  PREVIEW_REMOVE_TEST_ID,
  PREVIEW_RENDERING_GLOW_TEST_ID,
  PREVIEW_REVERT_TEST_ID,
  PREVIEW_SELECTION_TEST_ID,
  PREVIEW_STALE_TEST_ID,
  PREVIEW_UNDECODABLE_TEST_ID,
  PREVIEW_ZOOM_RESET_TEST_ID,
} from "./PreviewCanvas.constants";

interface Point {
  x: number;
  y: number;
}

interface ZoomRect extends Point {
  width: number;
  height: number;
}

interface Props {
  bitmap: ImageBitmap | undefined;
  originalBitmap?: ImageBitmap;
  decodable: boolean;
  isRendering: boolean;
  isStale: boolean;
  masks?: readonly Mask[];
  drawingMaskId?: string;
  onFile: (file: File) => void;
  onRevert: () => void;
  onRemove: () => void;
  onMaskDrawn?: (id: string, region: ZoomRect) => void;
}

const MIN_SELECTION_SIZE = 8;

const WHOLE_FRAME: ZoomRect = { x: 0, y: 0, width: 1, height: 1 };

const clampUnit = (value: number): number => Math.min(1, Math.max(0, value));

const PreviewCanvas = ({
  bitmap,
  originalBitmap,
  decodable,
  isRendering,
  isStale,
  masks = [],
  drawingMaskId,
  onFile,
  onRevert,
  onRemove,
  onMaskDrawn,
}: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragStartRef = useRef<Point | undefined>(undefined);
  const [zoom, setZoom] = useState<ZoomRect | undefined>(undefined);
  const [selection, setSelection] = useState<ZoomRect | undefined>(undefined);
  const [showOriginal, setShowOriginal] = useState(false);
  const [, setLayoutTick] = useState(0);
  const { isDragging, dropProps } = useFileDrop(onFile);

  const visibleBitmap =
    showOriginal && originalBitmap !== undefined ? originalBitmap : bitmap;

  useEffect(() => {
    const canvas = canvasRef.current;

    if (canvas === null || visibleBitmap === undefined) {
      return;
    }

    const viewportBitmap = bitmap ?? visibleBitmap;

    const source = zoom
      ? {
          x: zoom.x * visibleBitmap.width,
          y: zoom.y * visibleBitmap.height,
          width: zoom.width * visibleBitmap.width,
          height: zoom.height * visibleBitmap.height,
        }
      : {
          x: 0,
          y: 0,
          width: visibleBitmap.width,
          height: visibleBitmap.height,
        };

    const targetWidth = zoom
      ? zoom.width * viewportBitmap.width
      : viewportBitmap.width;
    const targetHeight = zoom
      ? zoom.height * viewportBitmap.height
      : viewportBitmap.height;

    canvas.width = targetWidth;
    canvas.height = targetHeight;
    canvas
      .getContext("2d")
      ?.drawImage(
        visibleBitmap,
        source.x,
        source.y,
        source.width,
        source.height,
        0,
        0,
        targetWidth,
        targetHeight,
      );

    setLayoutTick((tick) => tick + 1);
  }, [bitmap, visibleBitmap, zoom]);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (canvas === null || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() =>
      setLayoutTick((tick) => tick + 1),
    );
    observer.observe(canvas);

    return () => observer.disconnect();
  }, []);

  const pointFromPointer = (event: React.PointerEvent): Point => {
    const canvas = canvasRef.current!;
    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(
      bounds.width / canvas.width,
      bounds.height / canvas.height,
    );
    const displayWidth = canvas.width * scale;
    const displayHeight = canvas.height * scale;
    const offsetX = (bounds.width - displayWidth) / 2;
    const offsetY = (bounds.height - displayHeight) / 2;

    return {
      x: Math.max(
        0,
        Math.min(
          canvas.width,
          ((event.clientX - bounds.left - offsetX) / displayWidth) *
            canvas.width,
        ),
      ),
      y: Math.max(
        0,
        Math.min(
          canvas.height,
          ((event.clientY - bounds.top - offsetY) / displayHeight) *
            canvas.height,
        ),
      ),
    };
  };

  const rectFromPoints = (first: Point, second: Point): ZoomRect => ({
    x: Math.round(Math.min(first.x, second.x)),
    y: Math.round(Math.min(first.y, second.y)),
    width: Math.round(Math.abs(first.x - second.x)),
    height: Math.round(Math.abs(first.y - second.y)),
  });

  const toDisplayStyle = (rect: ZoomRect) => {
    const canvas = canvasRef.current;

    if (canvas === null || canvas.width === 0 || canvas.height === 0) {
      return undefined;
    }

    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(
      bounds.width / canvas.width,
      bounds.height / canvas.height,
    );
    const displayWidth = canvas.width * scale;
    const displayHeight = canvas.height * scale;

    return {
      left: (bounds.width - displayWidth) / 2 + rect.x * scale,
      top: (bounds.height - displayHeight) / 2 + rect.y * scale,
      width: rect.width * scale,
      height: rect.height * scale,
    };
  };

  const selectionStyle =
    selection === undefined ? undefined : toDisplayStyle(selection);

  const viewport = zoom ?? WHOLE_FRAME;

  const toCanvasRect = (region: ZoomRect): ZoomRect | undefined => {
    const canvas = canvasRef.current;

    if (canvas === null) {
      return undefined;
    }

    return {
      x: ((region.x - viewport.x) / viewport.width) * canvas.width,
      y: ((region.y - viewport.y) / viewport.height) * canvas.height,
      width: (region.width / viewport.width) * canvas.width,
      height: (region.height / viewport.height) * canvas.height,
    };
  };

  const toFrameRegion = (rect: ZoomRect): ZoomRect => {
    const canvas = canvasRef.current!;
    const x = viewport.x + (rect.x / canvas.width) * viewport.width;
    const y = viewport.y + (rect.y / canvas.height) * viewport.height;

    return {
      x: clampUnit(x),
      y: clampUnit(y),
      width: Math.max(
        MIN_MASK_EXTENT,
        clampUnit((rect.width / canvas.width) * viewport.width),
      ),
      height: Math.max(
        MIN_MASK_EXTENT,
        clampUnit((rect.height / canvas.height) * viewport.height),
      ),
    };
  };

  return (
    <div
      {...dropProps}
      className={twMerge(
        "relative flex min-h-64 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border bg-neutral-950 transition-colors lg:min-h-0",
        isDragging ? "border-brand-500" : "border-neutral-800",
      )}
    >
      <div className="absolute left-2 top-2 z-20 flex items-center gap-1 rounded-full border border-neutral-800 bg-neutral-950/80 p-1 backdrop-blur-sm">
        <button
          type="button"
          data-testid={PREVIEW_COMPARE_TEST_ID}
          aria-pressed={showOriginal}
          onPointerDown={() => setShowOriginal(true)}
          onPointerUp={() => setShowOriginal(false)}
          onPointerCancel={() => setShowOriginal(false)}
          onPointerLeave={() => setShowOriginal(false)}
          onKeyDown={(event) => {
            if (event.key === " " || event.key === "Enter") {
              event.preventDefault();
              setShowOriginal(true);
            }
          }}
          onKeyUp={(event) => {
            if (event.key === " " || event.key === "Enter") {
              setShowOriginal(false);
            }
          }}
          onBlur={() => setShowOriginal(false)}
          className="rounded-full text-[11px] font-medium text-neutral-300 transition-colors hover:text-brand-400 aria-pressed:bg-brand-600 aria-pressed:text-white"
        >
          Original
        </button>
        <button
          type="button"
          data-testid={PREVIEW_ZOOM_RESET_TEST_ID}
          aria-pressed={zoom !== undefined}
          disabled={zoom === undefined}
          onClick={() => setZoom(undefined)}
          className="rounded-full text-[11px] font-medium text-neutral-300 transition-colors hover:text-brand-400 aria-pressed:bg-brand-600 aria-pressed:text-white disabled:bg-transparent disabled:text-neutral-700"
        >
          Reset zoom
        </button>

        <span aria-hidden className="mx-1 h-6 w-px bg-neutral-800" />

        <button
          type="button"
          data-icon-button
          data-testid={PREVIEW_REVERT_TEST_ID}
          aria-label="Revert to original"
          title="Revert to original"
          onClick={onRevert}
          className="flex items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-900 hover:text-brand-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        >
          <Icon name="restore" className="size-5" />
        </button>

        <button
          type="button"
          data-icon-button
          data-testid={PREVIEW_REMOVE_TEST_ID}
          aria-label="Remove image"
          title="Remove image"
          onClick={onRemove}
          className="flex items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-900 hover:text-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
        >
          <Icon name="trash" className="size-5" />
        </button>
      </div>

      <div
        className={twMerge(
          "max-h-[70vh] max-w-full overflow-auto lg:max-h-full",
          zoom ? "h-[70vh] w-full" : undefined,
        )}
      >
        <div
          className={twMerge(
            "relative flex overflow-hidden",
            zoom ? "size-full items-center justify-center" : "w-max max-w-full",
          )}
        >
          <canvas
            ref={canvasRef}
            data-testid={PREVIEW_CANVAS_TEST_ID}
            className={twMerge(
              "min-w-0 cursor-crosshair object-contain touch-none",
              zoom
                ? "size-full"
                : "h-auto max-h-[70vh] w-auto max-w-full lg:max-h-full",
            )}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture?.(event.pointerId);
              dragStartRef.current = pointFromPointer(event);
              setSelection({ ...dragStartRef.current, width: 0, height: 0 });
            }}
            onPointerMove={(event) => {
              if (dragStartRef.current !== undefined) {
                setSelection(
                  rectFromPoints(dragStartRef.current, pointFromPointer(event)),
                );
              }
            }}
            onPointerUp={(event) => {
              const start = dragStartRef.current;
              dragStartRef.current = undefined;

              if (start === undefined) {
                return;
              }

              const next = rectFromPoints(start, pointFromPointer(event));
              setSelection(undefined);

              if (drawingMaskId !== undefined) {
                onMaskDrawn?.(drawingMaskId, toFrameRegion(next));
                return;
              }

              if (
                next.width >= MIN_SELECTION_SIZE &&
                next.height >= MIN_SELECTION_SIZE
              ) {
                setZoom(toFrameRegion(next));
              }
            }}
          />

          {masks.map((mask) => {
            const rect = toCanvasRect(mask);
            const style = rect === undefined ? undefined : toDisplayStyle(rect);

            if (style === undefined) {
              return undefined;
            }

            const isDrawing = drawingMaskId === mask.id;

            return (
              <div
                key={mask.id}
                data-testid={PREVIEW_MASK_TEST_ID}
                data-mask-id={mask.id}
                className={twMerge(
                  "pointer-events-none absolute flex items-start justify-start overflow-hidden",
                  mask.shape === "ellipse" ? "rounded-[50%]" : "rounded-sm",
                  mask.mode === "protect"
                    ? "border border-dashed border-amber-400/90 bg-amber-300/5"
                    : "border border-brand-400/90 bg-brand-300/10",
                  isDrawing ? "ring-1 ring-brand-300" : undefined,
                )}
                style={style}
              >
                <span className="max-w-full truncate bg-neutral-950/70 px-1 text-[10px] font-medium text-neutral-200">
                  {mask.name}
                  {mask.mode === "protect" ? " · protected" : ""}
                </span>
              </div>
            );
          })}
          {selectionStyle ? (
            <div
              data-testid={PREVIEW_SELECTION_TEST_ID}
              className="pointer-events-none absolute border border-brand-400 bg-brand-300/10"
              style={selectionStyle}
            />
          ) : undefined}
          <div
            data-testid={PREVIEW_RENDERING_GLOW_TEST_ID}
            aria-hidden="true"
            data-active={isRendering}
            className="image-render-shimmer pointer-events-none absolute inset-0 overflow-hidden bg-brand-100/[0.025]"
          >
            <div className="image-render-shimmer__glow absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-brand-100/20 to-transparent blur-2xl" />
          </div>
        </div>
      </div>

      {!decodable ? (
        <div
          data-testid={PREVIEW_UNDECODABLE_TEST_ID}
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-neutral-950/90 px-6 text-center"
        >
          <p className="text-sm font-medium text-brand-400">Undecodable</p>
          <p className="max-w-md text-xs text-neutral-400">
            The decoder refused this buffer. The pipeline still produced bytes
            and export will hand you exactly them.
          </p>
        </div>
      ) : undefined}
      {isStale ? (
        <div
          data-testid={PREVIEW_STALE_TEST_ID}
          className="pointer-events-none absolute inset-x-0 top-0 bg-red-950/90 px-3 py-2 text-center text-xs text-red-200"
        >
          A step failed, so this is the picture <em>before</em> it — not the
          recipe in the sidebar.
        </div>
      ) : undefined}
      {isDragging ? (
        <div
          data-testid={PREVIEW_DROP_HINT_TEST_ID}
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral-950/80 text-sm text-brand-400"
        >
          Drop to replace this photograph
        </div>
      ) : undefined}
      {drawingMaskId !== undefined ? (
        <p
          data-testid={PREVIEW_MASK_HINT_TEST_ID}
          className="pointer-events-none absolute inset-x-0 bottom-0 bg-brand-950/90 px-3 py-2 text-center text-xs text-brand-200"
        >
          Drag to set this mask. Zooming resumes once it is drawn.
        </p>
      ) : undefined}
      {isRendering ? (
        <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-neutral-900/80 px-3 py-1 text-[11px] font-medium text-neutral-400">
          developing
        </span>
      ) : undefined}
    </div>
  );
};

export default PreviewCanvas;
