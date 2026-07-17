import { StoreMount } from "@/components/store-mount";
import { AdsFooter } from "@/screens/ads/components/AdsFooter";
import { AdsHeader } from "@/screens/ads/components/AdsHeader";
import { AdsSidebar } from "@/screens/ads/components/AdsSidebar";
import { adsLayoutVars } from "@/screens/ads/constants";

export function AdsWorkspaceShell({ children }: { children: React.ReactNode }) {
  return (
    <main
      className="h-dvh overflow-hidden bg-background bg-null-grid bg-[size:32px_32px] text-foreground"
      style={adsLayoutVars}
    >
      <StoreMount />
      <div className="flex h-dvh flex-col bg-background/90">
        <AdsHeader />
        <div className="flex min-h-0 min-w-0 flex-1">
          <AdsSidebar />
          <section className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-background/80">
            {children}
          </section>
        </div>
        <AdsFooter />
      </div>
    </main>
  );
}
