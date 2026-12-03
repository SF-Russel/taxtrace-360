import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TaxTrace-360",
  description:
    "Geospatial business permit and revenue intelligence for Philippine local government units.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
