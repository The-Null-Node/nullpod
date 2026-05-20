import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Marker } from "../types";

function AutoPlaceButtonIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path
        d="M2 14.3333L9.4667 6.8666"
        stroke="#18181B"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M10.5335 5.8L11.6002 4.7333"
        stroke="#18181B"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M7.5335 1.4V3.8M6.3335 2.6H8.7335"
        stroke="#18181B"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path
        d="M13.8335 1V3.4M12.6335 2.2H15.0335"
        stroke="#18181B"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path
        d="M13.6335 6.8V9.2M12.4335 8H14.8335"
        stroke="#18181B"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MarkerRow({
  marker,
  index,
  onDelete,
  onEdit,
  onSelect,
}: {
  marker: Marker;
  index: number;
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-2 text-[length:var(--ads-body-size)] leading-[var(--ads-body-leading)]">
      <span className="w-4 shrink-0 font-semibold text-muted-foreground">
        {index + 1}
      </span>
      <div
        className={cn(
          "flex min-w-0 flex-1 items-center justify-between gap-2 overflow-hidden rounded-lg border px-3 py-2 shadow-soft",
          marker.isSelected
            ? "border-foreground bg-surface-subtle"
            : "border-border bg-panel",
        )}
      >
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          onClick={() => onSelect(marker.id)}
        >
          <span className="truncate font-semibold text-foreground">
            {marker.time}
          </span>
          <span
            className={cn(
              "shrink-0 rounded-lg px-2 py-1 text-[length:var(--ads-badge-size)] font-semibold leading-[var(--ads-badge-leading)]",
              marker.color,
            )}
          >
            {marker.kind}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            className="shrink-0 rounded-md border border-border bg-background px-2.5 py-1.5 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-foreground transition-colors hover:bg-surface-subtle"
            onClick={() => onEdit(marker.id)}
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(marker.id)}
            className="shrink-0 rounded-md bg-danger-soft p-2 text-danger transition-colors hover:bg-danger-soft/80"
            aria-label="Delete marker"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function MarkersPanel({
  markers,
  onDelete,
  onEditMarker,
  onSelectMarker,
  onOpenCreateMarker,
  onAutoPlace,
}: {
  markers: Marker[];
  onDelete: (id: string) => void;
  onEditMarker: (id: string) => void;
  onSelectMarker: (id: string) => void;
  onOpenCreateMarker: () => void;
  onAutoPlace: () => void;
}) {
  return (
    <div className="flex min-h-[var(--ads-card-h)] flex-col rounded-2xl border border-border bg-panel p-[var(--ads-panel-p)] shadow-soft">
      <div className="mb-4 flex items-center justify-between gap-2 text-[length:var(--ads-body-size)] leading-[var(--ads-body-leading)]">
        <h2 className="text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)]">
          Ad markers
        </h2>
        <span className="shrink-0 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-muted-foreground">
          {markers.length} markers
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        <div className="space-y-2.5">
          {markers.map((marker, idx) => (
            <MarkerRow
              key={marker.id}
              marker={marker}
              index={idx}
              onDelete={onDelete}
              onEdit={onEditMarker}
              onSelect={onSelectMarker}
            />
          ))}
        </div>
      </div>
      <div className="mt-auto pt-4">
        <div className="space-y-4">
          <Button
            variant="darkPanel"
            size="sm"
            className="h-[var(--ads-size-44)] w-full text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)]"
            onClick={onOpenCreateMarker}
          >
            Create ad marker <Plus className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="softPanel"
            size="sm"
            className="h-[40px] w-full justify-center rounded-[6px] border-[#E4E4E7] bg-background text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] hover:bg-surface-subtle"
            onClick={onAutoPlace}
          >
            <span className="inline-flex items-center gap-2">
              <span>Automatically place</span>
              <AutoPlaceButtonIcon />
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
