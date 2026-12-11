import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kombucha Store",
  description: "Locally brewed homemade kombucha.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
