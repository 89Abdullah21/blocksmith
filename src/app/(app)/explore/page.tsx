import { Globe } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "Explore" };

export default function ExplorePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Explore</h1>
        <p className="text-muted-foreground">Browse community blocks and snippets.</p>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-20">
          <Globe className="mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="text-muted-foreground">Community feed coming in Phase 6.</p>
        </CardContent>
      </Card>
    </div>
  );
}
