import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HireSphere — Your next move starts here",
  description: "One workspace for discovering opportunities, managing applications, and connecting with hiring teams.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
