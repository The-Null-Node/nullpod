import Image from "next/image";
import {
  useMemo,
  useState,
  type CSSProperties,
  type ComponentType,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { adsManrope } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import type { MarkerKind } from "@/types/domain";
import { adsLayoutVars } from "../constants";
import type { LibraryAd, OverlayType } from "../types";
import {
  ModalCaretSortIcon,
  ModalCheckIcon,
  ModalChevronDownIcon,
  ModalCloseIcon,
  ModalLibraryIcon,
  ModalMarkerABIcon,
  ModalMarkerAutoIcon,
  ModalMarkerStaticIcon,
  ModalSearchIcon,
} from "./modal/ModalVectorIcons";

const LARGE_AB_CARD_COUNT = 4;

type FolderSelection =
  | { key: "all" }
  | { key: `brand:${string}`; brand: string }
  | { key: `series:${string}:${string}`; brand: string; series: string };

function SelectionIndicator({ selected }: { selected: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded-[4px] border",
        selected
          ? "border-foreground bg-foreground text-background"
          : "border-[#18181b] bg-background",
      )}
      aria-hidden="true"
    >
      {selected ? <ModalCheckIcon className="h-[14px] w-[14px]" /> : null}
    </span>
  );
}

function FolderBadge({ label }: { label: string }) {
  return (
    <span className="rounded-lg border border-border px-[10px] py-[6px] text-[12px] font-semibold leading-4 text-foreground">
      {label}
    </span>
  );
}

function LargeLibraryCard({
  ad,
  selected,
  disabled,
  onClick,
}: {
  ad: LibraryAd;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        "flex h-[var(--ads-dialog-ab-card-h)] w-full items-center rounded-lg border border-border bg-background pl-[var(--ads-dialog-ab-card-px)] pr-[var(--ads-dialog-ab-card-pr)] py-[12px] text-left shadow-soft transition-colors",
        selected ? "border-foreground" : "border-border",
        disabled ? "cursor-not-allowed opacity-50" : "hover:bg-surface-subtle",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4 pr-4">
        <Image
          src={ad.image}
          alt={ad.title}
          width={138}
          height={105}
          unoptimized
          className="h-[var(--ads-dialog-ab-thumb-h)] w-[var(--ads-dialog-ab-thumb-w)] shrink-0 rounded-[4px] border border-[#d4d4d8] object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-bold leading-5 text-foreground">{ad.title}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-[12px] font-semibold leading-4 text-muted-foreground">
            <span>{ad.meta}</span>
            <span>—</span>
            <div className="flex items-center gap-2 text-foreground">
              <span className="h-[16px] w-[16px] rounded-full bg-brand-dot" />
              <span>{ad.creatorLabel}</span>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] font-semibold leading-4 text-muted-foreground">
            <FolderBadge label={ad.brand} />
            <span>{"->"}</span>
            <FolderBadge label={ad.series} />
          </div>
        </div>
      </div>
      <SelectionIndicator selected={selected} />
    </button>
  );
}

function CompactLibraryRow({
  ad,
  selected,
  disabled,
  onClick,
}: {
  ad: LibraryAd;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        "flex h-[var(--ads-dialog-ab-compact-h)] w-full items-center rounded-lg border border-border bg-background pl-[var(--ads-dialog-ab-card-px)] pr-[var(--ads-dialog-ab-card-pr)] py-[12px] text-left shadow-soft transition-colors",
        selected ? "border-foreground" : "border-border",
        disabled ? "cursor-not-allowed opacity-50" : "hover:bg-surface-subtle",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <Image
          src={ad.image}
          alt={ad.title}
          width={48}
          height={48}
          unoptimized
          className="h-[var(--ads-dialog-ab-compact-thumb)] w-[var(--ads-dialog-ab-compact-thumb)] shrink-0 rounded-[4px] object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-bold leading-5 text-foreground">{ad.title}</p>
          <p className="truncate text-[12px] font-semibold leading-4 text-muted-foreground">{ad.meta}</p>
        </div>
      </div>
      <SelectionIndicator selected={selected} />
    </button>
  );
}

function AbResultCard({
  ad,
  rank,
  highlighted,
}: {
  ad: LibraryAd;
  rank: number;
  highlighted: boolean;
}) {
  const content = (
    <div className="flex h-[var(--ads-dialog-ab-results-card-h)] w-full items-center rounded-lg border border-border bg-background pl-[var(--ads-dialog-ab-card-px)] pr-[var(--ads-dialog-ab-card-pr)] py-[12px] text-left shadow-soft">
      <div className="flex min-w-0 flex-1 items-center gap-4 pr-4">
        <Image
          src={ad.image}
          alt={ad.title}
          width={138}
          height={105}
          unoptimized
          className="h-[var(--ads-dialog-ab-thumb-h)] w-[var(--ads-dialog-ab-thumb-w)] shrink-0 rounded-[4px] border border-[#d4d4d8] object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-bold leading-5 text-foreground">{ad.title}</p>
          <p className="mt-2 text-[12px] font-semibold leading-4 text-muted-foreground">{ad.meta}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] font-semibold leading-4 text-muted-foreground">
            <FolderBadge label={ad.brand} />
            <span>{"->"}</span>
            <FolderBadge label={ad.series} />
          </div>
        </div>
      </div>
      <span
        className={cn(
          "rounded-lg px-[10px] py-[6px] text-[12px] font-semibold leading-4",
          highlighted
            ? "bg-[#bbf7d0] text-[#166534]"
            : "border border-foreground text-foreground",
        )}
      >
        {`#${rank}`}
      </span>
    </div>
  );

  if (!highlighted) return content;
  return <div className="rounded-lg border-[3px] border-success-ring bg-success-soft p-[2px]">{content}</div>;
}

export function Overlays({
  overlay,
  libraryAds,
  selectedCount,
  selectedStaticAdId,
  selectedAbAdIds,
  abResultAdIds,
  pendingMarkerKind,
  editingMarkerId,
  onClose,
  onConfirmCreateMarkerKind,
  onSelectStaticAd,
  onToggleAbAd,
  onConfirmStatic,
  onConfirmAbSelection,
  onRestartAbTest,
  onConfirmAb,
}: {
  overlay: OverlayType;
  libraryAds: LibraryAd[];
  selectedCount: number;
  selectedStaticAdId: string | null;
  selectedAbAdIds: string[];
  abResultAdIds: string[];
  pendingMarkerKind: MarkerKind | null;
  editingMarkerId: string | null;
  onClose: () => void;
  onConfirmCreateMarkerKind: (kind: MarkerKind) => void;
  onSelectStaticAd: (id: string) => void;
  onToggleAbAd: (id: string) => void;
  onConfirmStatic: () => void;
  onConfirmAbSelection: () => void;
  onRestartAbTest: () => void;
  onConfirmAb: () => void;
}) {
  const isLibraryOpen = overlay === "pick-static-ad" || overlay === "pick-ab-ads";
  const isStaticMode = overlay === "pick-static-ad";
  const isEditing = editingMarkerId !== null;
  const [selectedMarkerKind, setSelectedMarkerKind] = useState<MarkerKind | null>(null);
  const [folderSearch, setFolderSearch] = useState("");
  const [adSearch, setAdSearch] = useState("");
  const [selectedFolder, setSelectedFolder] = useState<FolderSelection>({ key: "all" });
  const [sortDirection, setSortDirection] = useState<"newest" | "oldest">("newest");
  const [expandedBrands, setExpandedBrands] = useState<Record<string, boolean>>({});

  const groupedBrands = useMemo(() => {
    const grouped = new Map<string, Set<string>>();

    for (const ad of libraryAds) {
      const campaigns = grouped.get(ad.brand) ?? new Set<string>();
      campaigns.add(ad.series);
      grouped.set(ad.brand, campaigns);
    }

    return Array.from(grouped.entries())
      .map(([brand, series]) => ({
        brand,
        series: Array.from(series).sort((left, right) => left.localeCompare(right)),
      }))
      .sort((left, right) => left.brand.localeCompare(right.brand));
  }, [libraryAds]);

  const defaultExpandedBrands = useMemo(
    () => Object.fromEntries(groupedBrands.map((folder) => [folder.brand, true])),
    [groupedBrands],
  );
  const effectiveExpandedBrands =
    Object.keys(expandedBrands).length === 0 ? defaultExpandedBrands : expandedBrands;

  const libraryAdsById = useMemo(
    () => new Map(libraryAds.map((ad) => [ad.id, ad])),
    [libraryAds],
  );

  const selectedAbAds = useMemo(
    () => selectedAbAdIds.map((id) => libraryAdsById.get(id)).filter((ad): ad is LibraryAd => Boolean(ad)),
    [libraryAdsById, selectedAbAdIds],
  );

  const resultAds = useMemo(
    () => abResultAdIds.map((id) => libraryAdsById.get(id)).filter((ad): ad is LibraryAd => Boolean(ad)),
    [abResultAdIds, libraryAdsById],
  );

  const resetLibraryUi = () => {
    setFolderSearch("");
    setAdSearch("");
    setSelectedFolder({ key: "all" });
    setSortDirection("newest");
    setExpandedBrands({});
  };

  const handleClose = () => {
    setSelectedMarkerKind(null);
    resetLibraryUi();
    onClose();
  };

  const handleRestart = () => {
    resetLibraryUi();
    onRestartAbTest();
  };

  const normalizedFolderSearch = folderSearch.trim().toLowerCase();
  const visibleFolders = useMemo(() => {
    if (!normalizedFolderSearch) {
      return groupedBrands;
    }

    return groupedBrands
      .map((folder) => {
        const matchesBrand = folder.brand.toLowerCase().includes(normalizedFolderSearch);
        const matchingSeries = folder.series.filter((series) =>
          series.toLowerCase().includes(normalizedFolderSearch),
        );

        if (!matchesBrand && matchingSeries.length === 0) {
          return null;
        }

        return {
          brand: folder.brand,
          series: matchesBrand ? folder.series : matchingSeries,
        };
      })
      .filter((folder): folder is { brand: string; series: string[] } => Boolean(folder));
  }, [groupedBrands, normalizedFolderSearch]);

  const normalizedAdSearch = adSearch.trim().toLowerCase();
  const visibleAds = useMemo(() => {
    const filtered = libraryAds.filter((ad) => {
      const matchesSearch =
        !normalizedAdSearch ||
        [ad.title, ad.meta, ad.brand, ad.series, ad.creatorLabel]
          .join(" ")
          .toLowerCase()
          .includes(normalizedAdSearch);

      const matchesFolder = (() => {
        if (selectedFolder.key === "all") {
          return true;
        }

        if ("series" in selectedFolder) {
          return ad.brand === selectedFolder.brand && ad.series === selectedFolder.series;
        }

        return ad.brand === selectedFolder.brand;
      })();

      return matchesSearch && matchesFolder;
    });

    const toTimestamp = (value: string) => {
      const timestamp = new Date(value).getTime();
      return Number.isNaN(timestamp) ? 0 : timestamp;
    };

    return filtered.sort((left, right) => {
      const leftValue = toTimestamp(left.createdAt);
      const rightValue = toTimestamp(right.createdAt);
      return sortDirection === "newest" ? rightValue - leftValue : leftValue - rightValue;
    });
  }, [libraryAds, normalizedAdSearch, selectedFolder, sortDirection]);

  const featuredAds = visibleAds.slice(0, LARGE_AB_CARD_COUNT);
  const compactAds = visibleAds.slice(LARGE_AB_CARD_COUNT);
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
      icon: ModalMarkerAutoIcon,
    },
    {
      label: "Static",
      description: "A marker for a specific ad that you select",
      value: "static",
      icon: ModalMarkerStaticIcon,
    },
    {
      label: "A/B test",
      description: "Compare the performance of multiple ads",
      value: "a_b",
      icon: ModalMarkerABIcon,
    },
  ];

  const libraryTitle = isStaticMode
    ? isEditing
      ? "Update ad selection"
      : "Ad library"
    : "A/B test";
  const libraryDescription = isStaticMode
    ? isEditing
      ? "Choose the replacement ad for this marker"
      : "Pick one ad for this marker"
    : "Select which ads you’d like to A/B test";
  const selectedSummaryLabel = isStaticMode
    ? selectedStaticAdId
      ? "1 ad selected"
      : "0 ads selected"
    : `${selectedCount} ads selected`;

  return (
    <>
      {overlay === "create-marker" ? (
        <Dialog open onOpenChange={(open) => !open && handleClose()}>
          <DialogContent
            hideCloseButton
            overlayClassName="z-[80] bg-overlay/45"
            style={adsLayoutVars as CSSProperties}
            className={cn(
              adsManrope.className,
              "z-[90] w-full max-w-[var(--ads-dialog-create-modal-w)] max-h-[var(--ads-dialog-max-h)] gap-0 overflow-y-auto rounded-2xl border border-border bg-background p-[var(--ads-dialog-create-modal-p)] shadow-modal sm:rounded-2xl",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <DialogTitle className="text-[14px] font-bold leading-5 text-foreground">
                  {isEditing ? "Update ad marker" : "Create ad marker"}
                </DialogTitle>
                <DialogDescription className="mt-2 text-[12px] font-semibold leading-4 text-muted-foreground">
                  {isEditing
                    ? "Change the marker type or update the ad selection for this insertion"
                    : "Insert a new ad marker into this episode"}
                </DialogDescription>
              </div>
              <button type="button" aria-label="Close modal" onClick={handleClose} className="text-foreground">
                <ModalCloseIcon className="h-[16px] w-[16px]" />
              </button>
            </div>

            <div className="mt-5 space-y-2.5">
              {markerOptions.map((option) => {
                const Icon = option.icon;
                const selected = resolvedMarkerKind === option.value;
                return (
                  <button
                    type="button"
                    key={option.value}
                    className={cn(
                      "flex h-[var(--ads-dialog-create-row-h)] w-full items-center justify-between rounded-lg border bg-background px-[12px] py-[8px] text-left shadow-soft transition-colors",
                      selected ? "border-foreground" : "border-border",
                    )}
                    onClick={() => setSelectedMarkerKind(option.value)}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="inline-flex h-[34px] w-[34px] items-center justify-center overflow-visible text-muted-foreground">
                        <Icon className="h-[15px] w-[15px] overflow-visible" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[14px] font-bold leading-5 text-foreground">
                          {option.label}
                        </span>
                        <span className="mt-1 block truncate text-[12px] font-semibold leading-4 text-muted-foreground">
                          {option.description}
                        </span>
                      </span>
                    </div>
                    <span className="inline-flex h-[16px] w-[16px] items-center justify-center rounded-full border border-foreground">
                      {selected ? <span className="h-[7px] w-[7px] rounded-full bg-foreground" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex justify-end gap-3">
              <Button variant="softPanel" size="sm" className="text-[12px] leading-4" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                variant="darkPanel"
                size="sm"
                className="text-[12px] leading-4"
                disabled={!resolvedMarkerKind}
                onClick={() => {
                  if (!resolvedMarkerKind) return;
                  setSelectedMarkerKind(null);
                  onConfirmCreateMarkerKind(resolvedMarkerKind);
                }}
              >
                {isEditing ? "Update marker" : "Select marker"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}

      {isLibraryOpen ? (
        <Dialog open onOpenChange={(open) => !open && handleClose()}>
          <DialogContent
            hideCloseButton
            overlayClassName="z-[80] bg-overlay/45"
            style={adsLayoutVars as CSSProperties}
            className={cn(
              adsManrope.className,
              "z-[90] w-full max-w-[var(--ads-dialog-ab-picker-w)] max-h-[var(--ads-dialog-max-h)] gap-0 overflow-y-auto rounded-[16px] border border-border bg-background p-[var(--ads-dialog-ab-shell-p)] shadow-modal sm:rounded-[16px]",
            )}
          >
            <button
              type="button"
              aria-label="Close modal"
              onClick={handleClose}
              className="absolute right-[26px] top-[26px] z-10 text-foreground"
            >
              <ModalCloseIcon className="h-[16px] w-[16px]" />
            </button>

            <div className="flex flex-col gap-[var(--ads-dialog-ab-section-gap)]">
              <div>
                <DialogTitle className="text-[14px] font-bold leading-5 text-foreground">
                  {libraryTitle}
                </DialogTitle>
                <DialogDescription className="mt-2 text-[12px] font-semibold leading-4 text-muted-foreground">
                  {libraryDescription}
                </DialogDescription>
              </div>

              <div className="h-px w-full bg-border" />

              <div className="grid grid-cols-[var(--ads-dialog-ab-pane-w)_1fr] gap-[var(--ads-dialog-ab-grid-gap)]">
                <aside className="rounded-[8px] bg-[#f4f4f5] p-3.5 shadow-soft">
                  <label className="mb-5 flex h-[38px] items-center gap-2.5 rounded-md border border-border bg-background px-3 text-[12px] font-semibold leading-4 text-muted-foreground">
                    <ModalSearchIcon className="h-[14px] w-[14px] shrink-0 overflow-visible" />
                    <input
                      value={folderSearch}
                      onChange={(event) => setFolderSearch(event.target.value)}
                      placeholder="Search library..."
                      className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
                    />
                  </label>

                  <div className="mb-5 flex items-center gap-3 text-[14px] font-bold leading-5 text-foreground">
                    <ModalLibraryIcon className="h-[20px] w-[20px] overflow-visible" />
                    <span>Ad library</span>
                  </div>

                  <div className="space-y-3.5 text-[12px] font-semibold leading-4 text-sidebar-foreground">
                    <button
                      type="button"
                      onClick={() => setSelectedFolder({ key: "all" })}
                      className={cn(
                        "flex w-full items-center justify-center rounded-[4px] px-4 py-2 text-left",
                        selectedFolder.key === "all" ? "bg-background text-foreground" : "text-foreground",
                      )}
                    >
                      <span className="flex-1 truncate">All folders</span>
                    </button>

                    {visibleFolders.map((folder) => {
                      const isExpanded = effectiveExpandedBrands[folder.brand] ?? true;
                      const brandKey = `brand:${folder.brand}` as const;

                      return (
                        <div key={folder.brand} className="space-y-3.5 rounded-[4px] pb-3.5">
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedBrands((current) => ({
                                ...current,
                                [folder.brand]: !isExpanded,
                              }));
                              setSelectedFolder({ key: brandKey, brand: folder.brand });
                            }}
                            className={cn(
                              "flex w-full items-center justify-between rounded-[4px] px-4 py-2 text-left",
                              selectedFolder.key === brandKey ? "bg-background text-foreground" : "text-foreground",
                            )}
                          >
                            <span className="truncate">{folder.brand}</span>
                            <span className={cn("shrink-0 text-muted-foreground", isExpanded ? "rotate-0" : "rotate-180")}>
                              <ModalChevronDownIcon className="h-[14px] w-[14px] overflow-visible" />
                            </span>
                          </button>

                          {isExpanded ? (
                            <div className="border-l border-[#d4d4d8] pl-4">
                              <div className="space-y-3.5">
                                {folder.series.map((series) => {
                                  const seriesKey = `series:${folder.brand}:${series}` as const;
                                  return (
                                    <button
                                      type="button"
                                      key={seriesKey}
                                      onClick={() =>
                                        setSelectedFolder({
                                          key: seriesKey,
                                          brand: folder.brand,
                                          series,
                                        })
                                      }
                                      className={cn(
                                        "flex w-full items-center justify-center rounded-[4px] px-4 py-2 text-left",
                                        selectedFolder.key === seriesKey
                                          ? "bg-background text-foreground"
                                          : "text-foreground",
                                      )}
                                    >
                                      <span className="flex-1 truncate">{series}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </aside>

                <div className="flex min-w-0 flex-col gap-[var(--ads-dialog-ab-section-gap)]">
                  <div className="flex items-center justify-end gap-5">
                    <button
                      type="button"
                      onClick={() =>
                        setSortDirection((current) => (current === "newest" ? "oldest" : "newest"))
                      }
                      className="flex h-[38px] items-center justify-center gap-2 rounded-md border border-border bg-background px-4 text-[12px] font-semibold leading-4 text-muted-foreground shadow-soft"
                    >
                      <ModalCaretSortIcon className="h-[14px] w-[14px] overflow-visible" />
                      <span>Upload date</span>
                    </button>
                    <label className="flex h-[38px] w-[170px] items-center gap-2.5 rounded-md border border-border bg-background px-3 text-[12px] font-semibold leading-4 text-muted-foreground shadow-soft">
                      <ModalSearchIcon className="h-[14px] w-[14px] shrink-0 overflow-visible" />
                      <input
                        value={adSearch}
                        onChange={(event) => setAdSearch(event.target.value)}
                        placeholder="Search ads..."
                        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
                      />
                    </label>
                  </div>

                  <div className="relative h-[500px] overflow-hidden">
                    <div className="max-h-[500px] space-y-[var(--ads-dialog-ab-list-gap)] overflow-y-auto pr-1">
                      {featuredAds.map((ad) => {
                        const isSelected = isStaticMode
                          ? selectedStaticAdId === ad.id
                          : selectedAbAdIds.includes(ad.id);
                        const disabled = !isStaticMode && !isSelected && selectedAbAdIds.length >= 2;

                        return (
                          <LargeLibraryCard
                            key={ad.id}
                            ad={ad}
                            selected={isSelected}
                            disabled={disabled}
                            onClick={() =>
                              isStaticMode ? onSelectStaticAd(ad.id) : onToggleAbAd(ad.id)
                            }
                          />
                        );
                      })}

                      {compactAds.map((ad) => {
                        const isSelected = isStaticMode
                          ? selectedStaticAdId === ad.id
                          : selectedAbAdIds.includes(ad.id);
                        const disabled = !isStaticMode && !isSelected && selectedAbAdIds.length >= 2;

                        return (
                          <CompactLibraryRow
                            key={ad.id}
                            ad={ad}
                            selected={isSelected}
                            disabled={disabled}
                            onClick={() =>
                              isStaticMode ? onSelectStaticAd(ad.id) : onToggleAbAd(ad.id)
                            }
                          />
                        );
                      })}

                      {visibleAds.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-[12px] font-semibold leading-4 text-muted-foreground">
                          No ads match the current library filters.
                        </div>
                      ) : null}
                    </div>

                    {compactAds.length > 0 ? (
                      <div className="pointer-events-none absolute bottom-0 left-0 h-[361px] w-[var(--ads-dialog-ab-card-w)] bg-gradient-to-b from-white/0 from-[83%] to-white" />
                    ) : null}
                  </div>

                  {!isStaticMode && selectedAbAds.length > 0 ? (
                    <div className="space-y-[var(--ads-dialog-ab-list-gap)]">
                      {selectedAbAds.map((ad) => (
                        <CompactLibraryRow
                          key={`selected:${ad.id}`}
                          ad={ad}
                          selected
                          disabled={false}
                          onClick={() => onToggleAbAd(ad.id)}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="h-px w-full bg-border" />

              <div className="flex items-center justify-end gap-4">
                <div className="flex flex-1 items-center">
                  <Button
                    variant="softPanel"
                    size="sm"
                    className="text-[12px] leading-4"
                    onClick={handleClose}
                  >
                    Cancel
                  </Button>
                </div>
                <p className="text-[12px] font-semibold leading-4 text-foreground">
                  {selectedSummaryLabel}
                </p>
                <Button
                  variant="darkPanel"
                  size="sm"
                  className="text-[12px] leading-4"
                  onClick={isStaticMode ? onConfirmStatic : onConfirmAbSelection}
                  disabled={isStaticMode ? !selectedStaticAdId : selectedAbAdIds.length < 2}
                >
                  {isStaticMode
                    ? isEditing
                      ? "Update static marker"
                      : "Create static marker"
                    : isEditing
                      ? "Update A/B test"
                      : "Create A/B test"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}

      {overlay === "ab-results" ? (
        <Dialog open onOpenChange={(open) => !open && handleClose()}>
          <DialogContent
            hideCloseButton
            overlayClassName="z-[80] bg-overlay/45"
            style={adsLayoutVars as CSSProperties}
            className={cn(
              adsManrope.className,
              "z-[90] w-full max-w-[var(--ads-dialog-ab-results-w)] max-h-[var(--ads-dialog-max-h)] gap-0 overflow-y-auto rounded-lg border border-border bg-background p-[var(--ads-dialog-ab-shell-p)] shadow-modal sm:rounded-lg",
            )}
          >
            <button
              type="button"
              aria-label="Close modal"
              onClick={handleClose}
              className="absolute right-[12px] top-[12px] z-10 text-foreground"
            >
              <ModalCloseIcon className="h-[16px] w-[16px]" />
            </button>

            <div className="flex flex-col gap-[var(--ads-dialog-ab-section-gap)]">
              <div>
                <DialogTitle className="text-[14px] font-bold leading-5 text-foreground">
                  {isEditing ? "Updated A/B test" : "A/B test results"}
                </DialogTitle>
                <DialogDescription className="mt-2 text-[12px] font-semibold leading-4 text-muted-foreground">
                  {resultAds.length} ads tested
                </DialogDescription>
              </div>

              <div className="space-y-[var(--ads-dialog-ab-list-gap)]">
                {resultAds.map((ad, index) => (
                  <AbResultCard
                    key={ad.id}
                    ad={ad}
                    rank={index + 1}
                    highlighted={index === 0}
                  />
                ))}

                {resultAds.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-[12px] font-semibold leading-4 text-muted-foreground">
                    No ranked ads are available for this A/B test yet.
                  </div>
                ) : null}
              </div>

              <div className="flex items-center justify-end gap-4">
                <Button
                  variant="softPanel"
                  size="sm"
                  className="text-[12px] leading-4"
                  onClick={handleRestart}
                >
                  New test
                </Button>
                <Button
                  variant="darkPanel"
                  size="sm"
                  className="text-[12px] leading-4"
                  onClick={onConfirmAb}
                  disabled={abResultAdIds.length < 2}
                >
                  Done
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}
