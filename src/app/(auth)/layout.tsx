import Link from "next/link";
import { Boxes } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 p-4">
      <div className="mb-8">
        <Link href="/" className="flex items-center gap-2 font-bold text-xl">
          <Boxes className="h-7 w-7 text-primary" />
          Blocksmith
        </Link>
      </div>
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}
