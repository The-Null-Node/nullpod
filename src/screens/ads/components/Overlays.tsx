import Image from "next/image";
import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  ListTree,
  LocateFixed,
  Search,
  TestTubes,
  X,
} from "lucide-react";
import {
  useMemo,
  useState,
  type ComponentType,
} from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { MarkerKind } from "@/types/domain";
import type { LibraryAd, OverlayType } from "../types";

type FolderFilter =
  | { type: "all" }
  | { type: "brand"; brand: string }
  | { type: "series"; brand: string; series: string };

type SortOption = "upload-date" | "title" | "brand" | "duration";

type FolderNode = {
  brand: string;
  series: string[];
};

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: "upload-date", label: "Upload date" },
  { value: "title", label: "Title A-Z" },
  { value: "brand", label: "Brand A-Z" },
  { value: "duration", label: "Duration" },
];

const normalizeText = (value: string) => value.trim().toLowerCase();

const matchesQuery = (values: string[], query: string) => {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return true;
  return values.some((value) => normalizeText(value).includes(normalizedQuery));
};

const parseDurationSeconds = (meta: string) => Number.parseInt(meta, 10) || 0;

const buildFolders = (libraryAds: LibraryAd[]): FolderNode[] => {
  const groupedCampaigns = new Map<string, Set<string>>();

  for (const ad of libraryAds) {
    const campaigns = groupedCampaigns.get(ad.brand) ?? new Set<string>();
    campaigns.add(ad.series);
    groupedCampaigns.set(ad.brand, campaigns);
  }

  return Array.from(groupedCampaigns.entries())
    .map(([brand, series]) => ({
      brand,
      series: Array.from(series).sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => a.brand.localeCompare(b.brand));
};

const sortLibraryAds = (
  libraryAds: Array<LibraryAd & { originalIndex: number }>,
  sortOption: SortOption,
) => {
  const sortedAds = [...libraryAds];

  if (sortOption === "title") {
    sortedAds.sort((a, b) => a.title.localeCompare(b.title));
    return sortedAds;
  }

  if (sortOption === "brand") {
    sortedAds.sort(
      (a, b) =>
        a.brand.localeCompare(b.brand) || a.title.localeCompare(b.title),
    );
    return sortedAds;
  }

  if (sortOption === "duration") {
    sortedAds.sort(
      (a, b) => parseDurationSeconds(b.meta) - parseDurationSeconds(a.meta),
    );
    return sortedAds;
  }

  sortedAds.sort((a, b) => a.originalIndex - b.originalIndex);
  return sortedAds;
};

export function Overlays({
  overlay,
  libraryAds,
  selectedCount,
  selectedStaticAdId,
  selectedAbAdIds,
  pendingMarkerKind,
  editingMarkerId,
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
  editingMarkerId: string | null;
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
  const isEditing = editingMarkerId !== null;
  const [selectedMarkerKind, setSelectedMarkerKind] =
    useState<MarkerKind | null>(null);
  const [folderSearchQuery, setFolderSearchQuery] = useState("");
  const [adSearchQuery, setAdSearchQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState<FolderFilter>({ type: "all" });
  const [sortOption, setSortOption] = useState<SortOption>("upload-date");
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const [expandedBrands, setExpandedBrands] = useState<Record<string, boolean>>({});

  const folders = useMemo(() => buildFolders(libraryAds), [libraryAds]);
  const defaultExpandedBrands = useMemo(
    () => Object.fromEntries(folders.map((folder) => [folder.brand, true])),
    [folders],
  );
  const effectiveExpandedBrands =
    Object.keys(expandedBrands).length === 0 ? defaultExpandedBrands : expandedBrands;

  const visibleFolders = useMemo(
    () =>
      folders.filter((folder) =>
        matchesQuery([folder.brand, ...folder.series], folderSearchQuery),
      ),
    [folderSearchQuery, folders],
  );

  const visibleAds = useMemo(() => {
    const filteredAds = libraryAds
      .map((ad, originalIndex) => ({ ...ad, originalIndex }))
      .filter((ad) => {
        if (folderFilter.type === "brand" && ad.brand !== folderFilter.brand) {
          return false;
        }

        if (
          folderFilter.type === "series" &&
          (ad.brand !== folderFilter.brand || ad.series !== folderFilter.series)
        ) {
          return false;
        }

        return matchesQuery(
          [ad.title, ad.meta, ad.brand, ad.series],
          adSearchQuery,
        );
      });

    return sortLibraryAds(filteredAds, sortOption);
  }, [adSearchQuery, folderFilter, libraryAds, sortOption]);

  const rankedAbResults = useMemo(
    () =>
      selectedAbAdIds
        .map((id) => libraryAds.find((ad) => ad.id === id) ?? null)
        .filter((ad): ad is LibraryAd => ad !== null),
    [libraryAds, selectedAbAdIds],
  );

  const handleClose = () => {
    setSelectedMarkerKind(null);
    setFolderSearchQuery("");
    setAdSearchQuery("");
    setFolderFilter({ type: "all" });
    setSortOption("upload-date");
    setExpandedBrands({});
    setIsSortMenuOpen(false);
    onClose();
  };

  const toggleBrand = (brand: string) => {
    setExpandedBrands((current) => {
      const nextCurrent =
        Object.keys(current).length === 0 ? defaultExpandedBrands : current;
      return {
        ...nextCurrent,
        [brand]: !(nextCurrent[brand] ?? true),
      };
    });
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

  const libraryTitle = isEditing ? "Update ad selection" : "Ad library";
  const libraryDescription = isStaticMode
    ? isEditing
      ? "Choose the replacement ad for this marker"
      : "Pick one ad for this marker"
    : isEditing
      ? "Adjust the ranked ads for this A/B marker"
      : "Pick multiple ads for A/B test";
  const confirmButtonLabel = isStaticMode
    ? isEditing
      ? "Update static marker"
      : "Create static marker"
    : isEditing
      ? "Update A/B test"
      : "Create A/B test";

  return (
    <>
      {overlay === "create-marker" && (
        <Dialog open onOpenChange={(open) => !open && handleClose()}>
          <DialogContent
            hideCloseButton
            overlayClassName="z-[80] bg-overlay/45"
            className="z-[90] w-full max-w-[var(--ads-dialog-create-w)] max-h-[var(--ads-dialog-max-h)] gap-0 overflow-y-auto rounded-lg border border-border bg-panel p-[var(--ads-dialog-p)] shadow-modal sm:rounded-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)]">
                  {isEditing ? "Update ad marker" : "Create ad marker"}
                </h3>
                <p className="mt-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                  {isEditing
                    ? "Change the marker type or update the ad selection for this insertion"
                    : "Insert a new ad marker into this episode"}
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
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg border bg-background px-[var(--ads-row-px)] py-[var(--ads-row-py)] text-left shadow-soft transition-colors",
                      selected ? "border-foreground" : "border-border",
                    )}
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
                {isEditing ? "Update marker" : "Select marker"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {isLibraryOpen && (
        <Dialog open onOpenChange={(open) => !open && handleClose()}>
          <DialogContent
            hideCloseButton
            overlayClassName="z-[80] bg-overlay/45"
            className="z-[90] w-full max-w-[var(--ads-dialog-picker-w)] max-h-[var(--ads-dialog-max-h)] gap-0 overflow-y-auto rounded-2xl border border-border bg-panel p-[var(--ads-dialog-p)] shadow-modal sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)]">
                  {libraryTitle}
                </h3>
                <p className="mt-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                  {libraryDescription}
                </p>
              </div>
              <button
                onClick={handleClose}
                className="shrink-0 text-muted-foreground"
              >
                <X className="h-[var(--ads-size-18)] w-[var(--ads-size-18w)]" />
              </button>
            </div>
            <div className="mt-6 grid grid-cols-[var(--ads-size-245w)_1fr] gap-[var(--ads-gap-24)]">
              <aside className="rounded-xl bg-surface-subtle p-[var(--ads-row-px)]">
                <label className="mb-4 flex h-[var(--ads-size-44)] items-center gap-2 rounded-md border border-border bg-panel px-3 text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)] text-muted-foreground">
                  <Search className="h-[var(--ads-size-16)] w-[var(--ads-size-16w)] shrink-0" />
                  <input
                    value={folderSearchQuery}
                    onChange={(event) => setFolderSearchQuery(event.target.value)}
                    placeholder="Search library..."
                    className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
                  />
                </label>
                <div className="mb-4 flex items-center gap-2 px-1 text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-foreground">
                  <ListTree className="h-[var(--ads-size-16)] w-[var(--ads-size-16w)]" />
                  Ad library
                </div>
                <ScrollArea className="max-h-[var(--ads-size-438)] pr-2">
                  <div className="space-y-3 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-sidebar-foreground">
                    <button
                      className={cn(
                        "flex w-full items-center rounded-md px-1.5 py-1 text-left",
                        folderFilter.type === "all"
                          ? "bg-panel text-foreground"
                          : "text-sidebar-foreground/80",
                      )}
                      onClick={() => setFolderFilter({ type: "all" })}
                    >
                      All folders
                    </button>
                    {visibleFolders.map((folder) => {
                      const isExpanded = effectiveExpandedBrands[folder.brand] ?? true;
                      const isBrandSelected =
                        folderFilter.type === "brand" &&
                        folderFilter.brand === folder.brand;

                      return (
                        <div key={folder.brand}>
                          <div className="flex items-center gap-1">
                            <button
                              className={cn(
                                "flex flex-1 items-center rounded-md px-1.5 py-1 text-left",
                                isBrandSelected
                                  ? "bg-panel text-foreground"
                                  : "text-sidebar-foreground/80",
                              )}
                              onClick={() =>
                                setFolderFilter({
                                  type: "brand",
                                  brand: folder.brand,
                                })
                              }
                            >
                              <span className="truncate">{folder.brand}</span>
                            </button>
                            <button
                              className="rounded-md p-1 text-muted-foreground"
                              onClick={() => toggleBrand(folder.brand)}
                              aria-label={
                                isExpanded
                                  ? `Collapse ${folder.brand}`
                                  : `Expand ${folder.brand}`
                              }
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-[var(--ads-size-12)] w-[var(--ads-size-12w)]" />
                              ) : (
                                <ChevronRight className="h-[var(--ads-size-12)] w-[var(--ads-size-12w)]" />
                              )}
                            </button>
                          </div>
                          {isExpanded && (
                            <div className="mt-1 space-y-1 pl-3 text-muted-foreground">
                              {folder.series.map((series) => {
                                const isSeriesSelected =
                                  folderFilter.type === "series" &&
                                  folderFilter.brand === folder.brand &&
                                  folderFilter.series === series;

                                return (
                                  <button
                                    key={series}
                                    className={cn(
                                      "block w-full rounded-md px-1.5 py-1 text-left",
                                      isSeriesSelected
                                        ? "bg-panel text-foreground"
                                        : "text-muted-foreground",
                                    )}
                                    onClick={() =>
                                      setFolderFilter({
                                        type: "series",
                                        brand: folder.brand,
                                        series,
                                      })
                                    }
                                  >
                                    <span className="truncate">{series}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </aside>
              <div className="min-w-0">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <DropdownMenu open={isSortMenuOpen} onOpenChange={setIsSortMenuOpen}>
                    <DropdownMenuTrigger asChild>
                      <button className="flex h-[var(--ads-size-44)] items-center gap-2 rounded-md border border-border bg-panel px-4 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                        {
                          SORT_OPTIONS.find((option) => option.value === sortOption)
                            ?.label
                        }
                        <ChevronDown className="h-[var(--ads-size-12)] w-[var(--ads-size-12w)]" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      className="min-w-[170px] rounded-xl border-border bg-panel p-1 shadow-modal"
                    >
                      <DropdownMenuRadioGroup
                        value={sortOption}
                        onValueChange={(value) => setSortOption(value as SortOption)}
                      >
                        {SORT_OPTIONS.map((option) => (
                          <DropdownMenuRadioItem
                            key={option.value}
                            value={option.value}
                            className={cn(
                              "rounded-lg px-3 py-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)]",
                              sortOption === option.value
                                ? "bg-surface-subtle text-foreground"
                                : "text-muted-foreground",
                            )}
                          >
                            {option.label}
                          </DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <label className="flex h-[var(--ads-size-44)] min-w-[180px] flex-1 items-center gap-2 rounded-md border border-border bg-panel px-3 text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)] text-muted-foreground sm:flex-none sm:min-w-[200px]">
                    <Search className="h-[var(--ads-size-16)] w-[var(--ads-size-16w)] shrink-0" />
                    <input
                      value={adSearchQuery}
                      onChange={(event) => setAdSearchQuery(event.target.value)}
                      placeholder="Search ads..."
                      className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
                    />
                  </label>
                </div>
                <ScrollArea className="max-h-[var(--ads-size-438)] pr-2">
                  <div className="space-y-2">
                  {visibleAds.map((ad) => {
                    const selectedIndex = isStaticMode
                      ? -1
                      : selectedAbAdIds.indexOf(ad.id);
                    const isSelected = isStaticMode
                      ? selectedStaticAdId === ad.id
                      : selectedIndex !== -1;

                    return (
                      <button
                        key={ad.id}
                        onClick={() =>
                          isStaticMode ? onSelectStaticAd(ad.id) : onToggleAbAd(ad.id)
                        }
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border bg-panel p-[var(--ads-gap-12)] text-left shadow-soft transition-colors",
                          isSelected ? "border-foreground" : "border-border",
                        )}
                      >
                        <Image
                          src={ad.image}
                          alt={ad.title}
                          width={96}
                          height={74}
                          className="h-[var(--ads-size-105)] w-[var(--ads-size-138w)] shrink-0 rounded object-cover"
                          unoptimized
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
                        {isStaticMode ? (
                          <div
                            className={cn(
                              "inline-flex h-[var(--ads-size-16)] w-[var(--ads-size-16w)] shrink-0 items-center justify-center rounded-[4px] border",
                              isSelected
                                ? "border-foreground bg-foreground text-background"
                                : "border-border-strong bg-panel",
                            )}
                          >
                            {isSelected ? (
                              <Check className="h-[var(--ads-size-12)] w-[var(--ads-size-12w)]" />
                            ) : null}
                          </div>
                        ) : isSelected ? (
                          <span className="rounded-lg border border-foreground bg-surface-subtle px-2 py-1 text-[length:var(--ads-badge-size)] font-semibold leading-[var(--ads-badge-leading)] text-foreground">
                            #{selectedIndex + 1}
                          </span>
                        ) : (
                          <div className="h-[var(--ads-size-16)] w-[var(--ads-size-16w)] shrink-0 rounded-[4px] border border-border-strong bg-panel" />
                        )}
                      </button>
                    );
                  })}
                  {visibleAds.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                      No ads match the current library filters.
                    </div>
                  ) : null}
                  </div>
                </ScrollArea>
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
                  {confirmButtonLabel}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {overlay === "ab-results" && (
        <Dialog open onOpenChange={(open) => !open && handleClose()}>
          <DialogContent
            hideCloseButton
            overlayClassName="z-[80] bg-overlay/45"
            className="z-[90] w-full max-w-[var(--ads-dialog-results-w)] max-h-[var(--ads-dialog-max-h)] gap-0 overflow-y-auto rounded-lg border border-border bg-panel p-[var(--ads-dialog-p)] shadow-modal sm:rounded-lg"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)]">
                  {isEditing ? "Updated A/B test" : "A/B test results"}
                </h3>
                <p className="mt-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                  {rankedAbResults.length} ads tested
                </p>
              </div>
              <button onClick={onClose} className="text-muted-foreground">
                <X className="h-[var(--ads-size-18)] w-[var(--ads-size-18w)]" />
              </button>
            </div>
            <ScrollArea className="mt-6 max-h-[var(--ads-size-438)] pr-2">
              <div className="space-y-4">
                {rankedAbResults.map((ad, index) => (
                  <div
                    key={ad.id}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border p-3",
                      index === 0
                        ? "border-[3px] border-success-ring bg-success-soft"
                        : "border-border bg-surface-subtle",
                    )}
                  >
                    <Image
                      src={ad.image}
                      alt={ad.title}
                      width={96}
                      height={74}
                      className="h-[var(--ads-size-105)] w-[var(--ads-size-138w)] shrink-0 rounded-lg object-cover"
                      unoptimized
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
                      #{index + 1}
                    </span>
                  </div>
                ))}
                {rankedAbResults.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                    No ranked ads are available for this A/B test yet.
                  </div>
                ) : null}
              </div>
            </ScrollArea>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="softPanel"
                size="sm"
                className="text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]"
                onClick={onClose}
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
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
