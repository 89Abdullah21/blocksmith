import { Plus, Library } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "Library" };

export default function LibraryPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Library</h1>
          <p className="text-muted-foreground">Your blocks and snippets.</p>
        </div>
        <Button asChild>
          <Link href="/library/new">
            <Plus className="mr-2 h-4 w-4" />
            New item
          </Link>
        </Button>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-20">
          <Library className="mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="text-muted-foreground">Library coming in Phase 2.</p>
        </CardContent>
      </Card>
    </div>
  );
}
