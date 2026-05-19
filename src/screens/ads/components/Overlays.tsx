import {
  Check,
  ChevronDown,
  CircleDashed,
  ListTree,
  LocateFixed,
  Search,
  TestTubes,
  X,
} from "lucide-react";
import { useMemo, useState, type ComponentType } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MarkerKind } from "@/types/domain";
import type { LibraryAd, OverlayType } from "../types";

export function Overlays({
  overlay,
  libraryAds,
  selectedCount,
  selectedStaticAdId,
  selectedAbAdIds,
  pendingMarkerKind,
  onClose,
  onConfirmCreateMarkerKind,
  onSelectStaticAd,
  onToggleAbAd,
  onConfirmStatic,
  onConfirmAb,
}: {
  overlay: OverlayType;
  libraryAds: LibraryAd[];
  selectedCount: number;
  selectedStaticAdId: string | null;
  selectedAbAdIds: string[];
  pendingMarkerKind: MarkerKind | null;
  onClose: () => void;
  onConfirmCreateMarkerKind: (kind: MarkerKind) => void;
  onSelectStaticAd: (id: string) => void;
  onToggleAbAd: (id: string) => void;
  onConfirmStatic: () => void;
  onConfirmAb: () => void;
}) {
  const isLibraryOpen =
    overlay === "pick-static-ad" || overlay === "pick-ab-ads";
  const isStaticMode = overlay === "pick-static-ad";
  const [selectedMarkerKind, setSelectedMarkerKind] = useState<MarkerKind | null>(null);
  const folders = useMemo<Array<{ label: string; children?: string[] }>>(() => {
    const groupedCampaigns = new Map<string, Set<string>>();

    for (const ad of libraryAds) {
      const campaigns = groupedCampaigns.get(ad.brand) ?? new Set<string>();
      campaigns.add(ad.series);
      groupedCampaigns.set(ad.brand, campaigns);
    }

    return [
      { label: "All folders" },
      ...Array.from(groupedCampaigns.entries()).map(([label, campaigns]) => ({
        label,
        children: Array.from(campaigns).sort(),
      })),
    ];
  }, [libraryAds]);
  const handleClose = () => {
    setSelectedMarkerKind(null);
    onClose();
  };
  const resolvedMarkerKind = selectedMarkerKind ?? pendingMarkerKind;

  const markerOptions: Array<{
    label: string;
    description: string;
    value: MarkerKind;
    icon: ComponentType<{ className?: string }>;
  }> = [
    {
      label: "Auto",
      description: "Automatic ad insertions",
      value: "auto",
      icon: CircleDashed,
    },
    {
      label: "Static",
      description: "A marker for a specific ad that you select",
      value: "static",
      icon: LocateFixed,
    },
    {
      label: "A/B test",
      description: "Compare the performance of multiple ads",
      value: "a_b",
      icon: TestTubes,
    },
  ];

  return (
    <>
      {overlay !== "none" && (
        <div className="fixed inset-0 z-[80] bg-overlay/45" onClick={handleClose} />
      )}

      {overlay === "create-marker" && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center p-[var(--ads-overlay-pad)]">
          <div className="pointer-events-auto w-full max-w-[var(--ads-dialog-create-w)] max-h-[var(--ads-dialog-max-h)] overflow-y-auto rounded-lg border border-border bg-panel p-[var(--ads-dialog-p)] shadow-modal">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)]">
                  Create ad marker
                </h3>
                <p className="mt-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                  Insert a new ad marker into this episode
                </p>
              </div>
              <button onClick={handleClose} className="text-muted-foreground">
                <X className="h-[var(--ads-size-18)] w-[var(--ads-size-18w)]" />
              </button>
            </div>
            <div className="mt-6 space-y-3">
              {markerOptions.map((option) => {
                const Icon = option.icon;
                const selected = resolvedMarkerKind === option.value;
                return (
                  <button
                    key={option.value}
                    className="flex w-full items-center justify-between rounded-lg border border-border bg-background px-[var(--ads-row-px)] py-[var(--ads-row-py)] text-left shadow-soft"
                    onClick={() => setSelectedMarkerKind(option.value)}
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span className="inline-flex h-[var(--ads-size-40)] w-[var(--ads-size-40)] items-center justify-center text-muted-foreground">
                        <Icon className="h-[var(--ads-size-18)] w-[var(--ads-size-18w)]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-foreground">
                          {option.label}
                        </span>
                        <span className="mt-1 block truncate text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                          {option.description}
                        </span>
                      </span>
                    </div>
                    <span className="inline-flex h-[var(--ads-size-16)] w-[var(--ads-size-16w)] items-center justify-center rounded-full border border-foreground">
                      {selected && (
                        <span className="h-[var(--ads-size-10)] w-[var(--ads-size-10)] rounded-full bg-foreground" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                variant="softPanel"
                size="sm"
                className="text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]"
                onClick={handleClose}
              >
                Cancel
              </Button>
              <Button
                variant="darkPanel"
                size="sm"
                className="text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]"
                disabled={!resolvedMarkerKind}
                onClick={() => {
                  if (!resolvedMarkerKind) return;
                  setSelectedMarkerKind(null);
                  onConfirmCreateMarkerKind(resolvedMarkerKind);
                }}
              >
                Select marker
              </Button>
            </div>
          </div>
        </div>
      )}

      {isLibraryOpen && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center p-[var(--ads-overlay-pad)]">
          <div className="pointer-events-auto w-full max-w-[var(--ads-dialog-picker-w)] max-h-[var(--ads-dialog-max-h)] overflow-y-auto rounded-2xl border border-border bg-panel p-[var(--ads-dialog-p)] shadow-modal">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)]">
                  Ad library
                </h3>
                <p className="mt-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                  {isStaticMode
                    ? "Pick one ad for this marker"
                    : "Pick multiple ads for A/B test"}
                </p>
              </div>
              <button
                onClick={onClose}
                className="shrink-0 text-muted-foreground"
              >
                <X className="h-[var(--ads-size-18)] w-[var(--ads-size-18w)]" />
              </button>
            </div>
            <div className="mt-6 grid grid-cols-[var(--ads-size-245w)_1fr] gap-[var(--ads-gap-24)]">
              <aside className="rounded-xl bg-surface-subtle p-[var(--ads-row-px)]">
                <div className="mb-4 flex h-[var(--ads-size-44)] items-center gap-2 rounded-md border border-border bg-panel px-3 text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)] text-muted-foreground">
                  <Search className="h-[var(--ads-size-16)] w-[var(--ads-size-16w)] shrink-0" />
                  <span className="truncate">Search library...</span>
                </div>
                <div className="mb-4 flex items-center gap-2 px-1 text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-foreground">
                  <ListTree className="h-[var(--ads-size-16)] w-[var(--ads-size-16w)]" />
                  Ad library
                </div>
                <div className="space-y-3 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-sidebar-foreground">
                  {folders.map((folder) => (
                    <div key={folder.label}>
                      <div className="flex items-center justify-between gap-2 rounded-md px-1.5 py-1">
                        <span className="truncate">{folder.label}</span>
                        {folder.children && (
                          <ChevronDown className="h-[var(--ads-size-12)] w-[var(--ads-size-12w)] shrink-0 text-muted-foreground" />
                        )}
                      </div>
                      {folder.children && (
                        <div className="mt-1 space-y-1 pl-3 text-muted-foreground">
                          {folder.children.map((child) => (
                            <div
                              key={child}
                              className="truncate rounded-md px-1.5 py-1"
                            >
                              {child}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </aside>
              <div className="min-w-0">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <button className="h-[var(--ads-size-44)] rounded-md border border-border bg-panel px-4 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                    Upload date
                  </button>
                  <div className="flex h-[var(--ads-size-44)] min-w-[180px] flex-1 items-center gap-2 rounded-md border border-border bg-panel px-3 text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)] text-muted-foreground sm:flex-none sm:min-w-[200px]">
                    <Search className="h-[var(--ads-size-16)] w-[var(--ads-size-16w)] shrink-0" />
                    <span className="truncate">Search ads...</span>
                  </div>
                </div>
                <div className="max-h-[var(--ads-size-438)] space-y-2 overflow-y-auto pr-1">
                  {libraryAds.map((ad) => {
                    const isSelected = isStaticMode
                      ? selectedStaticAdId === ad.id
                      : selectedAbAdIds.includes(ad.id);
                    return (
                      <button
                        key={ad.id}
                        onClick={() =>
                          isStaticMode
                            ? onSelectStaticAd(ad.id)
                            : onToggleAbAd(ad.id)
                        }
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border bg-panel p-[var(--ads-gap-12)] text-left shadow-soft",
                          isSelected ? "border-foreground" : "border-border",
                        )}
                      >
                        <img
                          src={ad.image}
                          alt={ad.title}
                          className="h-[var(--ads-size-105)] w-[var(--ads-size-138w)] shrink-0 rounded object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-foreground">
                            {ad.title}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                            <span className="truncate">{ad.meta}</span>
                            <span className="h-1 w-1 shrink-0 rounded-full bg-brand-dot" />
                            <span className="truncate">{ad.brand}</span>
                          </div>
                        </div>
                        <div
                          className={cn(
                            "inline-flex h-[var(--ads-size-16)] w-[var(--ads-size-16w)] shrink-0 items-center justify-center rounded-[4px] border",
                            isSelected
                              ? "border-foreground bg-foreground text-background"
                              : "border-border-strong bg-panel",
                          )}
                        >
                          {isSelected && (
                            <Check className="h-[var(--ads-size-12)] w-[var(--ads-size-12w)]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
              <Button
                variant="softPanel"
                size="sm"
                className="text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]"
                onClick={onClose}
              >
                Cancel
              </Button>
              <div className="flex items-center gap-4">
                <span className="text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                  {isStaticMode
                    ? selectedStaticAdId
                      ? "1 ad selected"
                      : "0 ads selected"
                    : `${selectedCount} ads selected`}
                </span>
                <Button
                  variant="darkPanel"
                  size="sm"
                  className="text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]"
                  onClick={isStaticMode ? onConfirmStatic : onConfirmAb}
                  disabled={
                    isStaticMode
                      ? !selectedStaticAdId
                      : selectedAbAdIds.length < 2
                  }
                >
                  {isStaticMode ? "Create static marker" : "Create A/B test"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {overlay === "ab-results" && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center p-[var(--ads-overlay-pad)]">
          <div className="pointer-events-auto w-full max-w-[var(--ads-dialog-results-w)] max-h-[var(--ads-dialog-max-h)] overflow-y-auto rounded-lg border border-border bg-panel p-[var(--ads-dialog-p)] shadow-modal">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)]">
                  A/B test results
                </h3>
                <p className="mt-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                  2 ads tested
                </p>
              </div>
              <button onClick={onClose} className="text-muted-foreground">
                <X className="h-[var(--ads-size-18)] w-[var(--ads-size-18w)]" />
              </button>
            </div>
            <div className="mt-6 space-y-4">
              {libraryAds.slice(0, 2).map((ad, index) => (
                <div
                  key={ad.id}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3",
                    index === 0
                      ? "border-[3px] border-success-ring bg-success-soft"
                      : "border-border bg-surface-subtle",
                  )}
                >
                  <img
                    src={ad.image}
                    alt={ad.title}
                    className="h-[var(--ads-size-105)] w-[var(--ads-size-138w)] shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-foreground">
                      {ad.title}
                    </p>
                    <p className="mt-1 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                      {ad.meta}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-lg px-3 py-1 text-[length:var(--ads-badge-size)] font-semibold leading-[var(--ads-badge-leading)]",
                      index === 0
                        ? "bg-tag-auto text-green-800"
                        : "border border-foreground text-foreground",
                    )}
                  >
                    {index === 0 ? "#1" : "#2"}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="softPanel"
                size="sm"
                className="text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]"
              >
                New test
              </Button>
              <Button
                variant="darkPanel"
                size="sm"
                className="text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]"
                onClick={onClose}
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
