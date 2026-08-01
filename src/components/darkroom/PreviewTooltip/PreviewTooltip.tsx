import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Thumbnail from "@/components/shared/Thumbnail/Thumbnail";
import type { ThumbnailState } from "../DarkroomTool/utils/useDarkroomWorker";
import { PREVIEW_TOOLTIP_TEST_ID } from "./PreviewTooltip.constants";

interface Props {
  thumbnail: ThumbnailState | undefined;
  label: string;
}

interface Position {
  left: number;
  top: number;
  above: boolean;
}

const TOOLTIP_WIDTH = 288;
const ESTIMATED_TOOLTIP_HEIGHT = 224;
const VIEWPORT_GAP = 8;

const PreviewTooltip = ({ thumbnail, label }: Props) => {
  const markerRef = useRef<HTMLSpanElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<Position>();

  useEffect(() => {
    const anchor = markerRef.current?.parentElement;

    if (anchor === undefined || anchor === null) {
      return;
    }

    const updatePosition = () => {
      const bounds = anchor.getBoundingClientRect();
      const maxLeft = Math.max(
        VIEWPORT_GAP,
        globalThis.innerWidth - TOOLTIP_WIDTH - VIEWPORT_GAP,
      );
      const above = bounds.top >= ESTIMATED_TOOLTIP_HEIGHT + VIEWPORT_GAP;

      setPosition({
        left: Math.min(
          Math.max(VIEWPORT_GAP, bounds.right - TOOLTIP_WIDTH),
          maxLeft,
        ),
        top: above ? bounds.top - VIEWPORT_GAP : bounds.bottom + VIEWPORT_GAP,
        above,
      });
    };

    const open = () => {
      updatePosition();
      setIsOpen(true);
    };
    const close = () => setIsOpen(false);
    const closeAfterFocus = (event: Event) => {
      const next = (event as FocusEvent).relatedTarget;

      if (!(next instanceof Node) || !anchor.contains(next)) {
        close();
      }
    };

    anchor.addEventListener("pointerenter", open);
    anchor.addEventListener("pointerleave", close);
    anchor.addEventListener("focusin", open);
    anchor.addEventListener("focusout", closeAfterFocus);
    globalThis.addEventListener("resize", updatePosition);
    globalThis.addEventListener("scroll", updatePosition, true);

    return () => {
      anchor.removeEventListener("pointerenter", open);
      anchor.removeEventListener("pointerleave", close);
      anchor.removeEventListener("focusin", open);
      anchor.removeEventListener("focusout", closeAfterFocus);
      globalThis.removeEventListener("resize", updatePosition);
      globalThis.removeEventListener("scroll", updatePosition, true);
    };
  }, []);

  const tooltip =
    isOpen && position !== undefined && typeof document !== "undefined"
      ? createPortal(
          <div
            role="tooltip"
            aria-label={`${label} preview`}
            data-testid={PREVIEW_TOOLTIP_TEST_ID}
            className="pointer-events-none fixed z-[9999] w-72 overflow-hidden rounded-xl border border-neutral-700 bg-neutral-950 shadow-2xl"
            style={{
              left: position.left,
              top: position.top,
              transform: position.above ? "translateY(-100%)" : undefined,
            }}
          >
            <Thumbnail
              bitmap={thumbnail?.bitmap}
              decodable={thumbnail?.decodable ?? true}
              isPending={thumbnail === undefined}
              className="aspect-auto rounded-none [&>canvas]:h-auto [&>canvas]:w-full"
            />
          </div>,
          document.body,
        )
      : undefined;

  return (
    <>
      <span ref={markerRef} aria-hidden className="absolute size-0" />
      {tooltip}
    </>
  );
};

export default PreviewTooltip;
