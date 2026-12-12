import Link from "next/link";
import { ArrowUpRight, Boxes } from "lucide-react";

const columns = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/#features" },
      { label: "Builder", href: "/#builder" },
      { label: "Explore blocks", href: "/explore" },
      { label: "Create an account", href: "/signup" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Documentation", href: "https://github.com/89Abdullah21/blocksmith/tree/main/docs" },
      {
        label: "Block standard",
        href: "https://github.com/89Abdullah21/blocksmith/blob/main/docs/BLOCK_STANDARD.md",
      },
      {
        label: "Architecture",
        href: "https://github.com/89Abdullah21/blocksmith/blob/main/docs/ARCHITECTURE.md",
      },
      { label: "GitHub", href: "https://github.com/89Abdullah21/blocksmith" },
    ],
  },
  {
    title: "Project",
    links: [
      {
        label: "Contributing",
        href: "https://github.com/89Abdullah21/blocksmith/blob/main/docs/CONTRIBUTING.md",
      },
      {
        label: "Security",
        href: "https://github.com/89Abdullah21/blocksmith/blob/main/docs/SECURITY.md",
      },
      { label: "Sign in", href: "/login" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 px-4 pb-6 sm:px-6">
      <div className="glass mx-auto max-w-6xl rounded-3xl px-6 py-10 sm:px-10">
        <div className="grid gap-10 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div className="max-w-xs">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 text-white shadow-sm dark:from-indigo-400 dark:to-indigo-600">
                <Boxes className="h-5 w-5" />
              </span>
              <span className="text-[15px] font-semibold tracking-tight">Blocksmith</span>
            </Link>
            <p className="text-muted-foreground mt-4 text-sm leading-relaxed">
              Build, organize, and share reusable frontend blocks. Assemble complete pages and
              export clean, production-ready HTML.
            </p>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h3 className="text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase">
                {column.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => {
                  const external = link.href.startsWith("http");
                  return (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        target={external ? "_blank" : undefined}
                        rel={external ? "noreferrer" : undefined}
                        className="group text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm transition-colors"
                      >
                        {link.label}
                        {external && (
                          <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className="text-muted-foreground mt-10 flex flex-col gap-3 border-t border-white/60 pt-6 text-xs sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
          <p>© {new Date().getFullYear()} Blocksmith. Free and open source.</p>
          <p className="flex items-center gap-1.5">Built with Next.js, Tailwind CSS and Supabase</p>
        </div>
      </div>
    </footer>
  );
}
