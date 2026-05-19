import { AdsWorkspaceShell } from "@/screens/ads/components/AdsWorkspaceShell";
import Index from "@/screens/Index";

export default async function EpisodeAdsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <AdsWorkspaceShell>
      <Index episodeId={id} />
    </AdsWorkspaceShell>
  );
}
