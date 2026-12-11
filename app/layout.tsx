import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ryzan TempMail — Temporary Email",
  description: "Temporary inbox service by Ryzan."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
