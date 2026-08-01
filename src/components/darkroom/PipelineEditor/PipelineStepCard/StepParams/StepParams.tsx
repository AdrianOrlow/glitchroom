import Select from "@/components/shared/Select/Select";
import Slider from "@/components/shared/Slider/Slider";
import type { PipelineStep } from "@/types/pipeline";
import { resolveRestartIntervalMcu } from "@/utils/jpeg/resolveRestartInterval";
import {
  AXIS_OPTIONS,
  BYTE_MUTATION_MODES,
  CHANNEL_PERMUTATIONS,
  MAX_BANDS_PER_ROW,
} from "./StepParams.constants";

interface Props {
  step: PipelineStep;
  frame?: { mcusPerLine: number; totalMcus: number };
  onChange: (patch: Record<string, unknown>) => void;
}

const StepParams = ({ step, frame, onChange }: Props) => {
  switch (step.kind) {
    case "jpeg.restart": {
      const { bandsPerRow } = step.params;
      const intervalMcu =
        frame === undefined
          ? undefined
          : resolveRestartIntervalMcu(
              frame.mcusPerLine,
              frame.totalMcus,
              bandsPerRow,
            );

      return (
        <Slider
          label="Bands per row"
          value={bandsPerRow}
          min={0}
          max={MAX_BANDS_PER_ROW}
          step={0.25}
          precision={2}
          hint={
            bandsPerRow <= 0
              ? "0 strips restart markers entirely."
              : intervalMcu === undefined
                ? "Density is relative, so it holds at any resolution."
                : `= ${intervalMcu} MCU at this resolution - relative, so the preview and the export agree.`
          }
          onChange={(next) => onChange({ bandsPerRow: next })}
        />
      );
    }

    case "jpeg.byteMutation":
      return (
        <>
          <Slider
            label="Events"
            value={step.params.events ?? 0}
            min={0}
            max={64}
            step={1}
            hint="Exact number of corruption events; it does not grow with file resolution."
            onChange={(events) => onChange({ events, density: undefined })}
          />
          <Slider
            label="Burst"
            unit="bytes"
            value={step.params.burst ?? 1}
            min={1}
            max={16}
            step={1}
            hint="Neighbouring mutations share one anchor, producing a gesture instead of uniform noise."
            onChange={(burst) => onChange({ burst })}
          />
          <Select
            label="Mode"
            value={step.params.mode}
            options={BYTE_MUTATION_MODES}
            onChange={(mode) => onChange({ mode })}
          />
          {step.params.mode === "replace" ? undefined : (
            <Slider
              label={step.params.mode === "xor" ? "Bit mask" : "Offset"}
              value={step.params.amount}
              min={0}
              max={255}
              onChange={(amount) => onChange({ amount })}
            />
          )}
          <Slider
            label="Range start"
            unit="%"
            value={step.params.rangeStart}
            min={0}
            max={100}
            onChange={(rangeStart) => onChange({ rangeStart })}
          />
          <Slider
            label="Range end"
            unit="%"
            value={step.params.rangeEnd}
            min={0}
            max={100}
            onChange={(rangeEnd) => onChange({ rangeEnd })}
          />
        </>
      );

    case "jpeg.reverse":
      return (
        <>
          <Slider
            label="Range start"
            unit="%"
            value={step.params.rangeStart}
            min={0}
            max={100}
            onChange={(rangeStart) => onChange({ rangeStart })}
          />
          <Slider
            label="Range end"
            unit="%"
            value={step.params.rangeEnd}
            min={0}
            max={100}
            onChange={(rangeEnd) => onChange({ rangeEnd })}
          />
        </>
      );

    case "jpeg.duplicate":
      return (
        <>
          <Slider
            label="Source"
            unit="%"
            value={step.params.sourceStart}
            min={0}
            max={100}
            onChange={(sourceStart) => onChange({ sourceStart })}
          />
          <Slider
            label="Length"
            unit="%"
            value={step.params.length}
            min={0}
            max={100}
            onChange={(length) => onChange({ length })}
          />
          <Slider
            label="Target"
            unit="%"
            value={step.params.targetStart}
            min={0}
            max={100}
            onChange={(targetStart) => onChange({ targetStart })}
          />
        </>
      );

    case "jpeg.interleave":
      return (
        <>
          <Slider
            label="First range"
            unit="%"
            value={step.params.firstStart}
            min={0}
            max={100}
            onChange={(firstStart) => onChange({ firstStart })}
          />
          <Slider
            label="Second range"
            unit="%"
            value={step.params.secondStart}
            min={0}
            max={100}
            onChange={(secondStart) => onChange({ secondStart })}
          />
          <Slider
            label="Length"
            unit="%"
            value={step.params.length}
            min={0}
            max={100}
            onChange={(length) => onChange({ length })}
          />
          <Slider
            label="Chunks"
            value={step.params.chunks ?? 8}
            min={2}
            max={32}
            step={1}
            hint="Alternating macro-regions on the 320 px reference grid."
            onChange={(chunks) => onChange({ chunks, chunkBytes: undefined })}
          />
        </>
      );

    case "bayer.phaseRoll":
      return (
        <>
          <Select
            label="Axis"
            value={step.params.axis}
            options={AXIS_OPTIONS}
            onChange={(axis) => onChange({ axis })}
          />
          <Slider
            label="Shift"
            unit="px"
            value={step.params.amount}
            min={-16}
            max={16}
            hint="Odd values re-colour the frame; even values only move it."
            onChange={(amount) => onChange({ amount })}
          />
        </>
      );

    case "bayer.swapGreens":
      return (
        <p className="text-xs text-neutral-500">
          No parameters - both green photosites change places in every 2x2
          block.
        </p>
      );

    case "bayer.bitMaskXor":
      return (
        <>
          <Slider
            label="Bit"
            value={step.params.bit}
            min={0}
            max={15}
            hint="High bits band the highlights, low bits only add noise."
            onChange={(bit) => onChange({ bit })}
          />
          <Slider
            label="Density"
            value={step.params.density}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(density) => onChange({ density })}
          />
        </>
      );

    case "bayer.rowShear":
      return (
        <>
          <Slider
            label="Every"
            unit="rows"
            value={step.params.everyK}
            min={1}
            max={64}
            onChange={(everyK) => onChange({ everyK })}
          />
          <Slider
            label="Shift"
            unit="px"
            value={step.params.amount}
            min={-64}
            max={64}
            onChange={(amount) => onChange({ amount })}
          />
        </>
      );

    case "block.dcDrift":
      return (
        <>
          <Slider
            label="Position"
            value={step.params.position}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(position) => onChange({ position })}
          />
          <Slider
            label="Pixel drift"
            value={step.params.amount}
            min={-128}
            max={128}
            hint="Independent of image and block size."
            onChange={(amount) => onChange({ amount })}
          />
          <Slider
            label="Restart width"
            unit="rows"
            value={step.params.restartFraction}
            min={0}
            max={8}
            step={0.25}
            precision={2}
            onChange={(restartFraction) => onChange({ restartFraction })}
          />
        </>
      );

    case "block.frequencyTruncate":
      return (
        <>
          <Select
            label="Remove"
            value={step.params.direction}
            options={[
              { value: "above", label: "Above cutoff" },
              { value: "below", label: "Below cutoff" },
            ]}
            onChange={(direction) => onChange({ direction })}
          />
          <Slider
            label="Frequency cutoff"
            value={step.params.cutoff}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(cutoff) => onChange({ cutoff })}
          />
          <Slider
            label="Block range start"
            value={step.params.start}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(start) => onChange({ start })}
          />
          <Slider
            label="Block range end"
            value={step.params.end}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(end) => onChange({ end })}
          />
        </>
      );

    case "block.exchangeAc":
      return (
        <>
          <Slider
            label="Block offset"
            value={step.params.blockOffset}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(blockOffset) => onChange({ blockOffset })}
          />
          <Slider
            label="Frequency start"
            value={step.params.frequencyStart}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(frequencyStart) => onChange({ frequencyStart })}
          />
          <Slider
            label="Frequency end"
            value={step.params.frequencyEnd}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(frequencyEnd) => onChange({ frequencyEnd })}
          />
          <Slider
            label="Block range start"
            value={step.params.start}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(start) => onChange({ start })}
          />
          <Slider
            label="Block range end"
            value={step.params.end}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(end) => onChange({ end })}
          />
        </>
      );

    case "block.rearrange":
      return (
        <>
          <Select
            label="Mode"
            value={step.params.mode}
            options={[
              { value: "duplicate", label: "Duplicate" },
              { value: "swap", label: "Swap" },
            ]}
            onChange={(mode) => onChange({ mode })}
          />
          <Slider
            label="Segment"
            value={step.params.segment}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(segment) => onChange({ segment })}
          />
          <Slider
            label="Source"
            value={step.params.source}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(source) => onChange({ source })}
          />
          <Slider
            label="Target"
            value={step.params.target}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(target) => onChange({ target })}
          />
          <Slider
            label="Length"
            value={step.params.length}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(length) => onChange({ length })}
          />
          <Slider
            label="Restart width"
            unit="rows"
            value={step.params.restartFraction}
            min={0.25}
            max={8}
            step={0.25}
            precision={2}
            onChange={(restartFraction) => onChange({ restartFraction })}
          />
        </>
      );

    case "block.xor":
      return (
        <>
          <Slider
            label="Bit mask"
            value={step.params.mask}
            min={0}
            max={255}
            onChange={(mask) => onChange({ mask })}
          />
          <Slider
            label="Frequency start"
            value={step.params.frequencyStart}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(frequencyStart) => onChange({ frequencyStart })}
          />
          <Slider
            label="Frequency end"
            value={step.params.frequencyEnd}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(frequencyEnd) => onChange({ frequencyEnd })}
          />
          <Slider
            label="Block range start"
            value={step.params.start}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(start) => onChange({ start })}
          />
          <Slider
            label="Block range end"
            value={step.params.end}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(end) => onChange({ end })}
          />
        </>
      );

    case "block.rotate":
      return (
        <>
          <Slider
            label="Rotation"
            value={step.params.amount}
            min={-1}
            max={1}
            step={0.01}
            precision={2}
            onChange={(amount) => onChange({ amount })}
          />
          <Slider
            label="Block range start"
            value={step.params.start}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(start) => onChange({ start })}
          />
          <Slider
            label="Block range end"
            value={step.params.end}
            min={0}
            max={1}
            step={0.01}
            precision={2}
            onChange={(end) => onChange({ end })}
          />
        </>
      );

    case "block.quantMismatch":
      return (
        <>
          <Slider
            label="Decode strength"
            value={step.params.strength}
            min={0.05}
            max={8}
            step={0.05}
            precision={2}
            onChange={(strength) => onChange({ strength })}
          />
          <Slider
            label="Radial bias"
            value={step.params.radialBias}
            min={-0.95}
            max={8}
            step={0.05}
            precision={2}
            onChange={(radialBias) => onChange({ radialBias })}
          />
        </>
      );

    default:
      return (
        <Select
          label="Arrangement"
          value={step.params.permutation.join(",")}
          options={CHANNEL_PERMUTATIONS}
          onChange={(value) =>
            onChange({ permutation: value.split(",").map(Number) })
          }
        />
      );
  }
};

export default StepParams;
