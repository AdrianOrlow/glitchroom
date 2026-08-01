import { useEffect, useRef } from "react";
import { usePipelineStore } from "@/store/pipelineStore";
import { decodePipelineFromHash } from "@/utils/pipeline/serializePipeline";

export const useRecipeFromUrl = () => {
  const replacePipeline = usePipelineStore((state) => state.replacePipeline);
  const hydrated = useRef(false);

  useEffect(() => {
    if (hydrated.current) {
      return;
    }

    hydrated.current = true;

    const { hash } = globalThis.location;

    if (hash.length <= 1) {
      return;
    }

    void decodePipelineFromHash(hash).then((restored) => {
      if (restored === undefined) {
        return;
      }

      replacePipeline(restored);
      globalThis.history.replaceState(
        undefined,
        "",
        `${globalThis.location.pathname}${globalThis.location.search}`,
      );
    });
  }, [replacePipeline]);
};
