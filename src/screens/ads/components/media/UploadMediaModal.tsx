"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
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

  return (
    <>
      <Button
        variant="darkPanel"
        size="sm"
        className="h-[var(--ads-size-44)] rounded-full px-5 text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em]"
        onClick={() => setIsOpen(true)}
      >
        <Plus className="mr-2 h-[var(--ads-size-16)] w-[var(--ads-size-16w)]" />
        Upload media
      </Button>

      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (uploadMutation.isPending) return;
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
            className="z-[90] w-full max-w-[560px] max-h-[var(--ads-dialog-max-h)] gap-0 overflow-y-auto rounded-2xl border border-border bg-panel p-[var(--ads-dialog-p)] shadow-modal sm:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <DialogTitle className="text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-foreground">
                  Upload media
                </DialogTitle>
                <DialogDescription className="mt-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                  Add a new video and decide where it belongs.
                </DialogDescription>
              </div>
              <button
                className="text-muted-foreground"
                onClick={() => {
                  if (uploadMutation.isPending) return;
                  setIsOpen(false);
                  resetForm();
                }}
              >
                <X className="h-[var(--ads-size-18)] w-[var(--ads-size-18w)]" />
              </button>
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <label className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Media title</label>
                <input
                  className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground"
                  value={assetTitle}
                  onChange={(event) => setAssetTitle(event.target.value)}
                  placeholder="Milk & Cancer episode master"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Destination</label>
                <Select
                  value={target}
                  onValueChange={(value) => setTarget(value as UploadTarget)}
                >
                  <SelectTrigger className="w-full rounded-2xl border-border bg-background px-4 py-3 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="asset-only">Asset only</SelectItem>
                    <SelectItem value="new-ad">New ad</SelectItem>
                    <SelectItem value="existing-ad">Existing ad</SelectItem>
                    <SelectItem value="new-episode">New episode</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 lg:col-span-2">
                <label className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Notes</label>
                <textarea
                  className="min-h-24 w-full rounded-2xl border border-border bg-background px-4 py-3 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground"
                  value={assetDescription}
                  onChange={(event) => setAssetDescription(event.target.value)}
                  placeholder="Optional context for this upload"
                />
              </div>
              <div className="space-y-2 lg:col-span-2">
                <label className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">File</label>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                  className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground"
                />
              </div>

              {(target === "new-ad" || target === "new-episode") && (
                <div className="space-y-2">
                  <label className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Podcast</label>
                  <Select
                    value={podcastId || undefined}
                    onValueChange={(value) =>
                      setPodcastId(value === "__none__" ? "" : value)
                    }
                  >
                    <SelectTrigger className="w-full rounded-2xl border-border bg-background px-4 py-3 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground">
                      <SelectValue placeholder="Select podcast" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">No podcast</SelectItem>
                      {(podcasts ?? []).map((podcast) => (
                        <SelectItem key={podcast.id} value={podcast.id}>
                          {podcast.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {target === "new-ad" && (
                <>
                  <div className="space-y-2">
                    <label className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Source</label>
                    <Select
                      value={sourceId || undefined}
                      onValueChange={setSourceId}
                    >
                      <SelectTrigger className="w-full rounded-2xl border-border bg-background px-4 py-3 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground">
                        <SelectValue placeholder="Select source" />
                      </SelectTrigger>
                      <SelectContent>
                        {(sources ?? []).map((source) => (
                          <SelectItem key={source.id} value={source.id}>
                            {source.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Brand</label>
                    <input
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground"
                      value={brand}
                      onChange={(event) => setBrand(event.target.value)}
                      placeholder="Eight Sleep"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Campaign</label>
                    <input
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground"
                      value={campaign}
                      onChange={(event) => setCampaign(event.target.value)}
                      placeholder="Pod 5"
                    />
                  </div>
                </>
              )}

              {target === "existing-ad" && (
                <div className="space-y-2 lg:col-span-2">
                  <label className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Existing ad</label>
                  <Select
                    value={existingAdId || undefined}
                    onValueChange={setExistingAdId}
                  >
                    <SelectTrigger className="w-full rounded-2xl border-border bg-background px-4 py-3 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground">
                      <SelectValue placeholder="Select ad" />
                    </SelectTrigger>
                    <SelectContent>
                      {(adLibrary ?? []).map((ad) => (
                        <SelectItem key={ad.id} value={ad.id}>
                          {ad.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {target === "new-episode" && (
                <div className="space-y-2">
                  <label className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Episode number</label>
                  <input
                    className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground"
                    value={episodeNumber}
                    onChange={(event) => setEpisodeNumber(event.target.value)}
                    placeholder="506"
                  />
                </div>
              )}
            </div>

            <div className="mt-5 flex items-center gap-3">
              <Button
                variant="softPanel"
                size="sm"
                className="text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]"
                onClick={() => {
                  if (uploadMutation.isPending) return;
                  setIsOpen(false);
                  resetForm();
                }}
              >
                Cancel
              </Button>
              <Button
                variant="darkPanel"
                size="sm"
                className="text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]"
                onClick={() => uploadMutation.mutate()}
                disabled={!selectedFile || !assetTitle || uploadMutation.isPending}
              >
                {uploadMutation.isPending ? "Uploading..." : "Upload media"}
              </Button>
            </div>

            {phaseLabel && (
              <div className="mt-5 rounded-2xl border border-border bg-background px-4 py-3 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
                <div className="uppercase tracking-[0.14em] text-foreground">{phaseLabel}</div>
                {uploadMessage && <div className="mt-2">{uploadMessage}</div>}
                {uploadSummary && (
                  <div className="mt-3 space-y-1 text-foreground">
                    <div>Media: {uploadSummary.assetTitle}</div>
                    {uploadSummary.adId && <div>Ad: {uploadSummary.adId}</div>}
                    {uploadSummary.episodeId && <div>Episode: {uploadSummary.episodeId}</div>}
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
