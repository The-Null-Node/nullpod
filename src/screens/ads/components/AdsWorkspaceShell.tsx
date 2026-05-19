import { Manrope } from "next/font/google";
import { StoreMount } from "@/components/store-mount";
import { AdsFooter } from "@/screens/ads/components/AdsFooter";
import { AdsHeader } from "@/screens/ads/components/AdsHeader";
import { AdsSidebar } from "@/screens/ads/components/AdsSidebar";
import { adsLayoutVars } from "@/screens/ads/constants";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export function AdsWorkspaceShell({ children }: { children: React.ReactNode }) {
  return (
    <main
      className={`${manrope.className} h-dvh overflow-hidden bg-background text-foreground`}
      style={adsLayoutVars}
    >
      <StoreMount />
      <div className="flex h-dvh flex-col bg-background">
        <AdsHeader />
        <div className="flex min-h-0 min-w-0 flex-1">
          <AdsSidebar />
          <section className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-background">
            {children}
          </section>
        </div>
        <AdsFooter />
      </div>
    </main>
  );
}
