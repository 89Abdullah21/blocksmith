import { Monitor } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "My Sites" };

export default function SitesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Sites</h1>
        <p className="text-muted-foreground">Build and export complete websites.</p>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-20">
          <Monitor className="mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="text-muted-foreground">Site builder coming in Phase 5.</p>
        </CardContent>
      </Card>
    </div>
  );
}
