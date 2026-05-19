"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

type UploadTarget = "asset-only" | "new-ad" | "existing-ad" | "new-episode";

export default function ImportPage() {
  const queryClient = useQueryClient();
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

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) {
        throw new Error("Select a file first");
      }

      const assetKind = target === "new-episode" ? "podcast" : "ad";
      const { asset, uploadUrl } = await api.createDirectUpload({
        kind: assetKind,
        title: assetTitle,
        description: assetDescription || null,
      });

      const uploadResponse = await fetch(uploadUrl, {
        method: "POST",
        body: selectedFile,
        headers: {
          "Content-Type": selectedFile.type || "application/octet-stream",
        },
      });
      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${uploadResponse.status}`);
      }

      const syncedAsset = await api.syncVideoAsset(asset.id, true).catch(() => asset);

      if (target === "existing-ad") {
        if (!existingAdId) {
          throw new Error("Select an existing ad");
        }
        await api.attachAssetToAd(existingAdId, {
          videoAssetId: syncedAsset.id,
          label: assetTitle,
          isPrimary: false,
        });
      }

      if (target === "new-ad") {
        if (!sourceId || !brand || !campaign) {
          throw new Error("Source, brand, and campaign are required for a new ad");
        }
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
      }

      if (target === "new-episode") {
        await api.createEpisode({
          podcastId: podcastId || null,
          title: assetTitle,
          description: assetDescription || null,
          episodeNumber: episodeNumber ? Number(episodeNumber) : null,
          thumbnailUrl: syncedAsset.thumbnailUrl,
          durationMs: syncedAsset.durationMs,
          mainVideoAssetId: syncedAsset.id,
          status: "draft",
        });
      }

      return syncedAsset;
    },
    onSuccess: async () => {
      setAssetTitle("");
      setAssetDescription("");
      setSelectedFile(null);
      setExistingAdId("");
      setPodcastId("");
      setSourceId("");
      setBrand("");
      setCampaign("");
      setEpisodeNumber("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["asset-library"] }),
        queryClient.invalidateQueries({ queryKey: ["ad-library"] }),
        queryClient.invalidateQueries({ queryKey: ["episode-library"] }),
      ]);
    },
  });

  return (
    <div className="space-y-8 p-6 sm:p-8">
      <section>
        <p className="text-sm font-medium text-muted-foreground">Import</p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Upload mock media</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Upload a file into the asset catalog, then optionally create a new ad or episode record from it.
        </p>
      </section>

      <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Asset title</label>
            <input
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              value={assetTitle}
              onChange={(event) => setAssetTitle(event.target.value)}
              placeholder="Episode 506 master"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Target</label>
            <select
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              value={target}
              onChange={(event) => setTarget(event.target.value as UploadTarget)}
            >
              <option value="asset-only">Asset only</option>
              <option value="new-ad">Create new ad</option>
              <option value="existing-ad">Attach to existing ad</option>
              <option value="new-episode">Create new episode</option>
            </select>
          </div>
          <div className="space-y-2 lg:col-span-2">
            <label className="text-sm font-medium text-foreground">Description</label>
            <textarea
              className="min-h-24 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              value={assetDescription}
              onChange={(event) => setAssetDescription(event.target.value)}
              placeholder="Notes about this upload"
            />
          </div>
          <div className="space-y-2 lg:col-span-2">
            <label className="text-sm font-medium text-foreground">File</label>
            <input
              type="file"
              accept="video/*"
              onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          {(target === "new-ad" || target === "new-episode") && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Podcast</label>
              <select
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                value={podcastId}
                onChange={(event) => setPodcastId(event.target.value)}
              >
                <option value="">Select podcast</option>
                {podcasts?.map((podcast) => (
                  <option key={podcast.id} value={podcast.id}>
                    {podcast.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {target === "new-ad" && (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Source</label>
                <select
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  value={sourceId}
                  onChange={(event) => setSourceId(event.target.value)}
                >
                  <option value="">Select source</option>
                  {sources?.map((source) => (
                    <option key={source.id} value={source.id}>
                      {source.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Brand</label>
                <input
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  value={brand}
                  onChange={(event) => setBrand(event.target.value)}
                  placeholder="Eight Sleep"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Campaign</label>
                <input
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  value={campaign}
                  onChange={(event) => setCampaign(event.target.value)}
                  placeholder="Pod 3"
                />
              </div>
            </>
          )}

          {target === "existing-ad" && (
            <div className="space-y-2 lg:col-span-2">
              <label className="text-sm font-medium text-foreground">Existing ad</label>
              <select
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                value={existingAdId}
                onChange={(event) => setExistingAdId(event.target.value)}
              >
                <option value="">Select ad</option>
                {adLibrary?.map((ad) => (
                  <option key={ad.id} value={ad.id}>
                    {ad.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {target === "new-episode" && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Episode number</label>
              <input
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                value={episodeNumber}
                onChange={(event) => setEpisodeNumber(event.target.value)}
                placeholder="506"
              />
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center gap-3">
          <button
            className="rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            onClick={() => uploadMutation.mutate()}
            disabled={!selectedFile || !assetTitle || uploadMutation.isPending}
          >
            {uploadMutation.isPending ? "Uploading..." : "Upload"}
          </button>
          {uploadMutation.isSuccess && (
            <span className="text-sm text-muted-foreground">Upload complete.</span>
          )}
          {uploadMutation.isError && (
            <span className="text-sm text-destructive">
              {uploadMutation.error instanceof Error ? uploadMutation.error.message : "Upload failed"}
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
