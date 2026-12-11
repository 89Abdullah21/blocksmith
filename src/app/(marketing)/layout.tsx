import Link from "next/link";
import { Boxes } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2 font-bold">
            <Boxes className="h-5 w-5 text-primary" />
            Blocksmith
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
            <Link href="#features" className="text-muted-foreground hover:text-foreground">
              Features
            </Link>
            <Link href="#builder" className="text-muted-foreground hover:text-foreground">
              Builder
            </Link>
            <Link href="/explore" className="text-muted-foreground hover:text-foreground">
              Explore
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">Get started free</Link>
            </Button>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t py-8">
        <div className="mx-auto max-w-6xl px-6 text-center text-sm text-muted-foreground">
          <p>
            Blocksmith is open source.{" "}
            <a href="#" className="hover:text-foreground">
              GitHub
            </a>{" "}
            ·{" "}
            <Link href="/explore" className="hover:text-foreground">
              Explore blocks
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
