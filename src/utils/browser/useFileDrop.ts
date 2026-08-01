import { type DragEvent, useCallback, useRef, useState } from "react";

export interface FileDropTarget {
  isDragging: boolean;
  dropProps: {
    onDragEnter: (event: DragEvent<HTMLElement>) => void;
    onDragOver: (event: DragEvent<HTMLElement>) => void;
    onDragLeave: (event: DragEvent<HTMLElement>) => void;
    onDrop: (event: DragEvent<HTMLElement>) => void;
  };
}

export const useFileDrop = (onFile: (file: File) => void): FileDropTarget => {
  const depth = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  const reset = useCallback(() => {
    depth.current = 0;
    setIsDragging(false);
  }, []);

  return {
    isDragging,
    dropProps: {
      onDragEnter: (event) => {
        event.preventDefault();
        depth.current += 1;
        setIsDragging(true);
      },

      onDragOver: (event) => {
        event.preventDefault();
      },

      onDragLeave: (event) => {
        event.preventDefault();
        depth.current -= 1;

        if (depth.current <= 0) {
          reset();
        }
      },

      onDrop: (event) => {
        event.preventDefault();
        reset();

        const file = event.dataTransfer?.files?.[0];

        if (file) {
          onFile(file);
        }
      },
    },
  };
};
