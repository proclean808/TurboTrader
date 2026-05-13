import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TurboTrader — Agent Terminal",
  description:
    "Hierarchical multi-agent execution terminal for market-signal analysis. Paper-only by default; live mutation gated by Risk Governor + human approval.",
  applicationName: "TurboTrader",
  robots: { index: false, follow: false }
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-bg-base text-fg-primary antialiased">
        {children}
      </body>
    </html>
  );
}
