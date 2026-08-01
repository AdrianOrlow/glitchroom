import PreviewTooltip from "@/components/darkroom/PreviewTooltip/PreviewTooltip";
import Icon from "@/components/shared/Icon/Icon";
import Thumbnail from "@/components/shared/Thumbnail/Thumbnail";
import { OP_DESCRIPTIONS, OP_LABELS } from "@/constants/pipeline";
import type { OpKind } from "@/types/pipeline";
import type { ThumbnailState } from "../DarkroomTool/utils/useDarkroomWorker";
import {
  OPERATION_OPTION_TEST_ID,
  OPERATION_PICKER_TEST_ID,
  OPERATION_THUMBNAIL_PREFIX,
} from "./OperationPicker.constants";

interface Props {
  kinds: readonly OpKind[];
  thumbnails: Record<string, ThumbnailState | undefined>;
  onAdd: (kind: OpKind) => void;
}

export const operationThumbnailKey = (kind: OpKind): string =>
  `${OPERATION_THUMBNAIL_PREFIX}${kind}`;

const OperationPicker = ({ kinds, thumbnails, onAdd }: Props) => (
  <div data-testid={OPERATION_PICKER_TEST_ID} className="flex flex-col gap-3">
    <ul className="flex flex-col gap-3">
      {kinds.map((kind) => {
        const thumbnail = thumbnails[operationThumbnailKey(kind)];

        return (
          <li key={kind} className="group/option relative">
            <button
              type="button"
              data-control-size="auto"
              data-testid={OPERATION_OPTION_TEST_ID}
              data-kind={kind}
              onClick={() => onAdd(kind)}
              className="flex w-full items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-900/40 p-3 text-left transition-colors hover:border-brand-500"
            >
              <Thumbnail
                bitmap={thumbnail?.bitmap}
                decodable={thumbnail?.decodable ?? true}
                isPending={thumbnail === undefined}
                className="w-20 shrink-0"
              />

              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-xs font-medium text-neutral-200">
                  {OP_LABELS[kind]}
                </span>
                <span className="line-clamp-2 text-[11px] leading-snug text-neutral-500">
                  {OP_DESCRIPTIONS[kind]}
                </span>
              </span>

              <span
                aria-hidden
                className="ml-auto flex size-[42px] shrink-0 items-center justify-center rounded-full text-neutral-600 transition-colors group-hover/option:bg-neutral-800 group-hover/option:text-brand-400"
              >
                <Icon name="plus" className="size-5" />
              </span>
            </button>
            <PreviewTooltip thumbnail={thumbnail} label={OP_LABELS[kind]} />
          </li>
        );
      })}
    </ul>
  </div>
);

export default OperationPicker;
