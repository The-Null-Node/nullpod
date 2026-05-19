import { AdsLauncher } from "@/screens/ads/components/AdsLauncher";
import { AdsWorkspaceShell } from "@/screens/ads/components/AdsWorkspaceShell";

export default function AdsPage() {
  return (
    <AdsWorkspaceShell>
      <AdsLauncher />
    </AdsWorkspaceShell>
  );
}
