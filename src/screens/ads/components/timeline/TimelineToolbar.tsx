import { RotateCcw, RotateCw } from "lucide-react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { ZoomMinusIcon, ZoomPlusIcon } from "./TimelineVectorIcons";

type TimelineToolbarProps = {
  currentTime: string;
  zoom: number;
  setZoom: (value: number) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};

export function TimelineToolbar({
  currentTime,
  zoom,
  setZoom,
  undo,
  redo,
  canUndo,
  canRedo,
}: TimelineToolbarProps) {
  return (
    <div className="mb-[var(--ads-body-leading)] flex flex-wrap items-center justify-between gap-3">
      <div className="flex w-[var(--ads-toolbar-w)] items-center gap-[var(--ads-toolbar-gap)] text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
        <button
          className="flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-40"
          onClick={undo}
          disabled={!canUndo}
        >
          <RotateCcw className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)]" /> Undo
        </button>
        <button
          className="flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-40"
          onClick={redo}
          disabled={!canRedo}
        >
          <RotateCw className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)]" /> Redo
        </button>
      </div>
      <div className="rounded-lg border border-border bg-surface-subtle px-3 py-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
        {currentTime}
      </div>
      <div className="flex w-[200px] items-center gap-3 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
        <ZoomMinusIcon className="h-[16.29px] w-[16.28px] shrink-0" />
        <SliderPrimitive.Root
          value={[zoom]}
          onValueChange={(value) => setZoom(value[0] ?? 0)}
          min={0}
          max={100}
          step={1}
          className="relative flex h-3 flex-1 touch-none select-none items-center"
        >
          <SliderPrimitive.Track className="relative h-1 w-full grow overflow-hidden rounded-full bg-[#F4F4F5]">
            <SliderPrimitive.Range className="absolute h-full bg-[#D4D4D8]" />
          </SliderPrimitive.Track>
          <SliderPrimitive.Thumb className="block h-3 w-3 rounded-full bg-[#27272A] shadow-none outline-none" />
        </SliderPrimitive.Root>
        <ZoomPlusIcon className="h-[16.29px] w-[16.29px] shrink-0" />
      </div>
    </div>
  );
}
