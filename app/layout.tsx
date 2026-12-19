import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Catalog Studio — Create. Customise. Share.",
  description:
    "Create professional digital product catalogues, export PDFs and share with a QR code.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
