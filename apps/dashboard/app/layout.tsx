import type { Metadata } from "next";
import "../styles/globals.css";
import { SidebarNav } from "@/components/SidebarNav";
import { LiveRegionProvider } from "@/components/LiveRegion";

export const metadata: Metadata = {
  title: "SalvageHire · Operator Dashboard",
  description: "Accessible multi-agent dashboard for a UK salvage vehicle hire business.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body className="bg-paper text-ink antialiased">
        <a href="#main" className="skip-link">Skip to main content</a>
        <LiveRegionProvider>
          <div className="flex min-h-screen">
            <SidebarNav />
            <main id="main" role="main" className="flex-1 p-6 max-w-[1400px]">
              {children}
            </main>
          </div>
        </LiveRegionProvider>
      </body>
    </html>
  );
}
