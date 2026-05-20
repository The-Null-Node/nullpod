"use client";

import { useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/api";
import { adsManrope } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { adsLayoutVars } from "../../constants";
import {
  ModalChevronDownIcon,
  ModalCloseIcon,
  ModalPlusIcon,
} from "../modal/ModalVectorIcons";

type UploadTarget = "asset-only" | "new-ad" | "existing-ad" | "new-episode";

type UploadPhase =
  | "idle"
  | "creating-ticket"
  | "uploading-bytes"
  | "waiting-for-ingest"
  | "linking-records"
  | "success"
  | "error";

type UploadSummary = {
  assetId: string;
  assetTitle: string;
  target: UploadTarget;
  adId?: string;
  episodeId?: string;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const CLOUDFLARE_BASIC_DIRECT_UPLOAD_MAX_BYTES = 200 * 1024 * 1024;

const UPLOAD_TARGET_LABELS: Record<UploadTarget, string> = {
  "asset-only": "Asset only",
  "new-ad": "New ad",
  "existing-ad": "Existing ad",
  "new-episode": "New episode",
};

const uploadFieldLabelClassName =
  "text-[12px] font-bold uppercase tracking-[0.16em] text-muted-foreground";
const uploadInputClassName =
  "h-[var(--ads-dialog-upload-control-h)] w-full rounded-lg border border-border bg-background px-4 text-[12px] font-semibold leading-4 text-foreground shadow-soft outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground focus:ring-2 focus:ring-ring focus:ring-offset-2";
const uploadSelectTriggerClassName =
  "h-[var(--ads-dialog-upload-control-h)] w-full rounded-lg border border-border bg-background px-4 text-[12px] font-semibold leading-4 text-foreground shadow-soft outline-none transition-colors focus:border-foreground focus:ring-2 focus:ring-ring focus:ring-offset-2 [&>svg]:hidden";
const uploadSelectContentClassName =
  "rounded-lg border border-border bg-background p-1 text-foreground shadow-modal";
const uploadSelectItemClassName =
  "rounded-md py-2 pl-8 pr-3 text-[12px] font-semibold leading-4 focus:bg-surface-subtle focus:text-foreground";

const formatUploadFileSize = (bytes: number) => {
  if (bytes >= 1024 * 1024) {
    const megabytes = bytes / (1024 * 1024);
    return `${megabytes >= 10 ? Math.round(megabytes) : megabytes.toFixed(1)} MB`;
  }

  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

export function UploadMediaModal() {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [assetTitle, setAssetTitle] = useState("");
  const [assetDescription, setAssetDescription] = useState("");
  const [target, setTarget] = useState<UploadTarget>("asset-only");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [existingAdId, setExistingAdId] = useState("");
  const [podcastId, setPodcastId] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [brand, setBrand] = useState("");
  const [campaign, setCampaign] = useState("");
  const [episodeNumber, setEpisodeNumber] = useState("");
  const [uploadPhase, setUploadPhase] = useState<UploadPhase>("idle");
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploadSummary, setUploadSummary] = useState<UploadSummary | null>(null);

  const { data: adLibrary } = useQuery({
    queryKey: ["ad-library"],
    queryFn: api.getAdLibrary,
  });
  const { data: podcasts } = useQuery({
    queryKey: ["podcasts"],
    queryFn: api.getPodcasts,
  });
  const { data: sources } = useQuery({
    queryKey: ["sources"],
    queryFn: api.getSources,
  });

  const waitForAssetReady = async (assetId: string) => {
    const maxAttempts = 30;
    const intervalMs = 2000;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const syncedAsset = await api.syncVideoAsset(assetId);
      const statusLabel = syncedAsset.ingestStatus === "ready"
        ? "Ready"
        : syncedAsset.ingestStatus === "error"
          ? "Failed"
          : syncedAsset.ingestStatus === "uploading"
            ? "Uploading"
            : "Processing";

      setUploadMessage(
        `${statusLabel} asset ${attempt}/${maxAttempts}${
          syncedAsset.playbackHlsUrl ? " • HLS ready" : ""
        }`,
      );

      if (
        syncedAsset.ingestStatus === "ready" &&
        syncedAsset.durationMs > 0 &&
        Boolean(syncedAsset.playbackHlsUrl)
      ) {
        return syncedAsset;
      }

      if (syncedAsset.ingestStatus === "error") {
        throw new Error("Video processing failed on the provider.");
      }

      if (attempt < maxAttempts) {
        await wait(intervalMs);
      }
    }

    throw new Error("Timed out waiting for the uploaded asset to become playable.");
  };

  const resetForm = () => {
    setAssetTitle("");
    setAssetDescription("");
    setTarget("asset-only");
    setSelectedFile(null);
    setExistingAdId("");
    setPodcastId("");
    setSourceId("");
    setBrand("");
    setCampaign("");
    setEpisodeNumber("");
    setUploadPhase("idle");
    setUploadMessage(null);
    setUploadSummary(null);
  };

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) {
        throw new Error("Select a file first");
      }

      if (selectedFile.size > CLOUDFLARE_BASIC_DIRECT_UPLOAD_MAX_BYTES) {
        throw new Error(
          "Files over 200 MB require resumable upload support before they can be uploaded here.",
        );
      }

      setUploadSummary(null);

      const assetKind = target === "new-episode" ? "podcast" : "ad";
      setUploadPhase("creating-ticket");
      setUploadMessage("Preparing upload...");
      const { asset, uploadUrl } = await api.createDirectUpload({
        kind: assetKind,
        title: assetTitle,
        description: assetDescription || null,
      });

      setUploadPhase("uploading-bytes");
      setUploadMessage("Uploading media...");
      const formData = new FormData();
      formData.append("file", selectedFile);
      const uploadResponse = await fetch(uploadUrl, {
        method: "POST",
        body: formData,
      });

      if (!uploadResponse.ok) {
        const responseText = await uploadResponse.text();
        console.error("[upload] direct-upload-failed", {
          status: uploadResponse.status,
          statusText: uploadResponse.statusText,
          responseText,
          fileName: selectedFile.name,
          fileSize: selectedFile.size,
          fileType: selectedFile.type,
          uploadUrl,
          target,
        });

        void api.logUploadDiagnostics({
          status: uploadResponse.status,
          statusText: uploadResponse.statusText,
          responseText,
          fileName: selectedFile.name,
          fileSize: selectedFile.size,
          fileType: selectedFile.type,
          uploadUrl,
          target,
        });

        throw new Error("Upload failed. Check the file size or upload format.");
      }

      setUploadPhase("waiting-for-ingest");
      setUploadMessage("Waiting for the stream to become playable...");
      const syncedAsset = await waitForAssetReady(asset.id);
      setUploadPhase("linking-records");

      if (target === "existing-ad") {
        if (!existingAdId) {
          throw new Error("Select an existing ad");
        }
        setUploadMessage("Attaching the ready media to the selected ad...");
        await api.attachAssetToAd(existingAdId, {
          videoAssetId: syncedAsset.id,
          label: assetTitle,
          isPrimary: false,
        });
        return {
          summary: {
            assetId: syncedAsset.id,
            assetTitle: syncedAsset.title,
            target,
            adId: existingAdId,
          } satisfies UploadSummary,
        };
      }

      if (target === "new-ad") {
        if (!sourceId || !brand || !campaign) {
          throw new Error("Source, brand, and campaign are required for a new ad");
        }
        setUploadMessage("Creating the ad and linking the ready media...");
        const ad = await api.createAd({
          sourceId,
          podcastId: podcastId || null,
          title: assetTitle,
          description: assetDescription || null,
          brand,
          campaign,
        });
        await api.attachAssetToAd(ad.id, {
          videoAssetId: syncedAsset.id,
          label: assetTitle,
          isPrimary: true,
        });
        return {
          summary: {
            assetId: syncedAsset.id,
            assetTitle: syncedAsset.title,
            target,
            adId: ad.id,
          } satisfies UploadSummary,
        };
      }

      if (target === "new-episode") {
        setUploadMessage("Creating the episode with the ready master asset...");
        const episode = await api.createEpisode({
          podcastId: podcastId || null,
          title: assetTitle,
          description: assetDescription || null,
          episodeNumber: episodeNumber ? Number(episodeNumber) : null,
          thumbnailUrl: syncedAsset.thumbnailUrl,
          durationMs: syncedAsset.durationMs,
          mainVideoAssetId: syncedAsset.id,
          status: "draft",
        });
        return {
          summary: {
            assetId: syncedAsset.id,
            assetTitle: syncedAsset.title,
            target,
            episodeId: episode.id,
          } satisfies UploadSummary,
        };
      }

      return {
        summary: {
          assetId: syncedAsset.id,
          assetTitle: syncedAsset.title,
          target,
        } satisfies UploadSummary,
      };
    },
    onSuccess: async ({ summary }) => {
      setUploadPhase("success");
      setUploadMessage("Media upload complete.");
      setUploadSummary(summary);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["video-assets"] }),
        queryClient.invalidateQueries({ queryKey: ["episodes"] }),
        queryClient.invalidateQueries({ queryKey: ["ads"] }),
        queryClient.invalidateQueries({ queryKey: ["asset-library"] }),
        queryClient.invalidateQueries({ queryKey: ["ad-library"] }),
        queryClient.invalidateQueries({ queryKey: ["episode-library"] }),
      ]);
    },
    onError: (error) => {
      setUploadPhase("error");
      setUploadMessage(error instanceof Error ? error.message : "Upload failed.");
    },
  });

  const phaseLabel =
    uploadPhase === "idle"
      ? null
      : uploadPhase === "creating-ticket"
        ? "Preparing upload"
        : uploadPhase === "uploading-bytes"
          ? "Uploading"
          : uploadPhase === "waiting-for-ingest"
            ? "Waiting for stream"
            : uploadPhase === "linking-records"
              ? "Linking"
              : uploadPhase === "success"
                ? "Complete"
                : "Error";
  const isPending = uploadMutation.isPending;
  const showStatusCard = Boolean(phaseLabel || uploadMessage || uploadSummary);
  const selectedFileMeta = selectedFile
    ? `${formatUploadFileSize(selectedFile.size)}${selectedFile.type ? ` • ${selectedFile.type}` : ""}`
    : "Up to 200 MB direct upload";

  const closeModal = () => {
    if (isPending) return;
    setIsOpen(false);
    resetForm();
  };

  return (
    <>
      <Button
        variant="darkPanel"
        size="sm"
        className="h-[var(--ads-size-44)] rounded-full px-5 text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em]"
        onClick={() => setIsOpen(true)}
      >
        <ModalPlusIcon className="h-[var(--ads-size-16)] w-[var(--ads-size-16w)]" />
        Upload media
      </Button>

      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (isPending) return;
          setIsOpen(open);
          if (!open) {
            resetForm();
          }
        }}
      >
        {isOpen && (
          <DialogContent
            hideCloseButton
            overlayClassName="z-[80] bg-overlay/45"
            style={adsLayoutVars as CSSProperties}
            className={cn(
              adsManrope.className,
              "z-[90] w-full max-w-[var(--ads-dialog-upload-w)] max-h-[var(--ads-dialog-max-h)] gap-0 overflow-y-auto rounded-[16px] border border-border bg-background p-[var(--ads-dialog-upload-shell-p)] shadow-modal sm:rounded-[16px]",
            )}
          >
            <div className="flex flex-col gap-[var(--ads-dialog-upload-section-gap)]">
              <div className="flex items-start justify-between gap-[var(--ads-dialog-upload-header-gap)]">
                <div>
                  <DialogTitle className="text-[14px] font-bold leading-5 text-foreground">
                    Upload media
                  </DialogTitle>
                  <DialogDescription className="mt-2 max-w-[34rem] text-[12px] font-semibold leading-4 text-muted-foreground">
                    Add a new video, wait for stream readiness, and link it only after the asset is playable.
                  </DialogDescription>
                </div>
                <button
                  type="button"
                  aria-label="Close modal"
                  className="flex h-[var(--ads-dialog-upload-close-hit)] w-[var(--ads-dialog-upload-close-hit)] shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-surface-subtle"
                  onClick={closeModal}
                >
                  <ModalCloseIcon className="h-[16px] w-[16px]" />
                </button>
              </div>

              <div className="h-px w-full bg-border" />

              <div className="grid gap-[var(--ads-dialog-upload-grid-gap)] lg:grid-cols-2">
                <div className="space-y-[var(--ads-dialog-upload-field-gap)]">
                  <label className={uploadFieldLabelClassName}>Media title</label>
                  <input
                    className={uploadInputClassName}
                    value={assetTitle}
                    onChange={(event) => setAssetTitle(event.target.value)}
                    placeholder="Milk & Cancer episode master"
                  />
                </div>
                <div className="space-y-[var(--ads-dialog-upload-field-gap)]">
                  <label className={uploadFieldLabelClassName}>Destination</label>
                  <Select
                    value={target}
                    onValueChange={(value) => setTarget(value as UploadTarget)}
                  >
                    <SelectTrigger className={uploadSelectTriggerClassName}>
                      <SelectValue />
                      <div className="ml-3 shrink-0 text-muted-foreground">
                        <ModalChevronDownIcon className="h-[14px] w-[14px]" />
                      </div>
                    </SelectTrigger>
                    <SelectContent
                      sideOffset={8}
                      className={cn(adsManrope.className, uploadSelectContentClassName)}
                    >
                      <SelectItem className={uploadSelectItemClassName} value="asset-only">Asset only</SelectItem>
                      <SelectItem className={uploadSelectItemClassName} value="new-ad">New ad</SelectItem>
                      <SelectItem className={uploadSelectItemClassName} value="existing-ad">Existing ad</SelectItem>
                      <SelectItem className={uploadSelectItemClassName} value="new-episode">New episode</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-[var(--ads-dialog-upload-field-gap)] lg:col-span-2">
                  <label className={uploadFieldLabelClassName}>File</label>
                  <label className="flex min-h-[var(--ads-dialog-upload-control-h)] cursor-pointer items-center justify-between gap-4 rounded-lg border border-border bg-background px-4 py-3 text-left shadow-soft transition-colors hover:bg-surface-subtle focus-within:border-foreground focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-[12px] font-semibold leading-4",
                          selectedFile ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {selectedFile ? selectedFile.name : "Choose a video file to upload"}
                      </span>
                      <span className="mt-1 block truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        {selectedFileMeta}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full border border-border bg-panel px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
                      {selectedFile ? "Replace file" : "Choose file"}
                    </span>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="space-y-[var(--ads-dialog-upload-field-gap)] lg:col-span-2">
                  <label className={uploadFieldLabelClassName}>Notes</label>
                  <textarea
                    className="min-h-[var(--ads-dialog-upload-textarea-min-h)] w-full rounded-lg border border-border bg-background px-4 py-3 text-[12px] font-semibold leading-4 text-foreground shadow-soft outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    value={assetDescription}
                    onChange={(event) => setAssetDescription(event.target.value)}
                    placeholder="Optional context for this upload"
                  />
                </div>

                {(target === "new-ad" || target === "new-episode") && (
                  <div className="space-y-[var(--ads-dialog-upload-field-gap)]">
                    <label className={uploadFieldLabelClassName}>Podcast</label>
                    <Select
                      value={podcastId || undefined}
                      onValueChange={(value) =>
                        setPodcastId(value === "__none__" ? "" : value)
                      }
                    >
                      <SelectTrigger className={uploadSelectTriggerClassName}>
                        <SelectValue placeholder="Select podcast" />
                        <div className="ml-3 shrink-0 text-muted-foreground">
                          <ModalChevronDownIcon className="h-[14px] w-[14px]" />
                        </div>
                      </SelectTrigger>
                      <SelectContent
                        sideOffset={8}
                        className={cn(adsManrope.className, uploadSelectContentClassName)}
                      >
                        <SelectItem className={uploadSelectItemClassName} value="__none__">No podcast</SelectItem>
                        {(podcasts ?? []).map((podcast) => (
                          <SelectItem className={uploadSelectItemClassName} key={podcast.id} value={podcast.id}>
                            {podcast.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {target === "new-ad" && (
                  <>
                    <div className="space-y-[var(--ads-dialog-upload-field-gap)]">
                      <label className={uploadFieldLabelClassName}>Source</label>
                      <Select
                        value={sourceId || undefined}
                        onValueChange={setSourceId}
                      >
                        <SelectTrigger className={uploadSelectTriggerClassName}>
                          <SelectValue placeholder="Select source" />
                          <div className="ml-3 shrink-0 text-muted-foreground">
                            <ModalChevronDownIcon className="h-[14px] w-[14px]" />
                          </div>
                        </SelectTrigger>
                        <SelectContent
                          sideOffset={8}
                          className={cn(adsManrope.className, uploadSelectContentClassName)}
                        >
                          {(sources ?? []).map((source) => (
                            <SelectItem className={uploadSelectItemClassName} key={source.id} value={source.id}>
                              {source.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-[var(--ads-dialog-upload-field-gap)]">
                      <label className={uploadFieldLabelClassName}>Brand</label>
                      <input
                        className={uploadInputClassName}
                        value={brand}
                        onChange={(event) => setBrand(event.target.value)}
                        placeholder="Eight Sleep"
                      />
                    </div>
                    <div className="space-y-[var(--ads-dialog-upload-field-gap)]">
                      <label className={uploadFieldLabelClassName}>Campaign</label>
                      <input
                        className={uploadInputClassName}
                        value={campaign}
                        onChange={(event) => setCampaign(event.target.value)}
                        placeholder="Pod 5"
                      />
                    </div>
                  </>
                )}

                {target === "existing-ad" && (
                  <div className="space-y-[var(--ads-dialog-upload-field-gap)] lg:col-span-2">
                    <label className={uploadFieldLabelClassName}>Existing ad</label>
                    <Select
                      value={existingAdId || undefined}
                      onValueChange={setExistingAdId}
                    >
                      <SelectTrigger className={uploadSelectTriggerClassName}>
                        <SelectValue placeholder="Select ad" />
                        <div className="ml-3 shrink-0 text-muted-foreground">
                          <ModalChevronDownIcon className="h-[14px] w-[14px]" />
                        </div>
                      </SelectTrigger>
                      <SelectContent
                        sideOffset={8}
                        className={cn(adsManrope.className, uploadSelectContentClassName)}
                      >
                        {(adLibrary ?? []).map((ad) => (
                          <SelectItem className={uploadSelectItemClassName} key={ad.id} value={ad.id}>
                            {ad.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {target === "new-episode" && (
                  <div className="space-y-[var(--ads-dialog-upload-field-gap)]">
                    <label className={uploadFieldLabelClassName}>Episode number</label>
                    <input
                      className={uploadInputClassName}
                      inputMode="numeric"
                      value={episodeNumber}
                      onChange={(event) => setEpisodeNumber(event.target.value)}
                      placeholder="506"
                    />
                  </div>
                )}
              </div>

              {showStatusCard ? (
                <div className="rounded-xl border border-border bg-panel px-4 py-3 shadow-soft">
                  {phaseLabel ? (
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
                      {phaseLabel}
                    </div>
                  ) : null}
                  {uploadMessage ? (
                    <div className="mt-[var(--ads-dialog-upload-status-gap)] text-[12px] font-semibold leading-4 text-muted-foreground">
                      {uploadMessage}
                    </div>
                  ) : null}
                  {uploadSummary ? (
                    <div className="mt-[var(--ads-dialog-upload-status-gap)] grid gap-1 text-[12px] font-semibold leading-4 text-foreground">
                      <div>Media: {uploadSummary.assetTitle}</div>
                      <div>Destination: {UPLOAD_TARGET_LABELS[uploadSummary.target]}</div>
                      {uploadSummary.adId ? <div>Ad: {uploadSummary.adId}</div> : null}
                      {uploadSummary.episodeId ? <div>Episode: {uploadSummary.episodeId}</div> : null}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="h-px w-full bg-border" />

              <div className="flex items-center justify-end gap-[var(--ads-dialog-upload-footer-gap)]">
                <Button
                  variant="softPanel"
                  size="sm"
                  className="text-[12px] leading-4"
                  onClick={closeModal}
                >
                  Cancel
                </Button>
                <Button
                  variant="darkPanel"
                  size="sm"
                  className="text-[12px] leading-4"
                  onClick={() => uploadMutation.mutate()}
                  disabled={!selectedFile || !assetTitle || isPending}
                >
                  {isPending ? "Uploading..." : "Upload media"}
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
