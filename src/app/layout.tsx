import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "Blocksmith — Build websites from reusable blocks",
    template: "%s | Blocksmith",
  },
  description:
    "A free, open-source platform to build, share and remix reusable frontend blocks into complete websites.",
  keywords: ["blocks", "components", "frontend", "website builder", "open source"],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Blocksmith",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
