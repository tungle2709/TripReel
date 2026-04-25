import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TravelMap — TikTok Location Extractor",
  description: "Extract and map travel locations from TikTok videos using AI",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
