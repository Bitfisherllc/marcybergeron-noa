import type { ReactNode } from "react";
import { AdminSiteBarGate } from "@/components/AdminSiteBarGate";
import { BackToTop } from "@/components/BackToTop";
import { InlineEditProvider } from "@/components/InlineEditContext";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <InlineEditProvider>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-paper focus:px-3 focus:py-2 focus:text-sm"
      >
        Skip to content
      </a>
      <AdminSiteBarGate />
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <BackToTop />
    </InlineEditProvider>
  );
}
