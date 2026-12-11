import { NewSiteForm } from "@/components/builder/new-site-form";

export const metadata = { title: "New Site" };

export default function NewSitePage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Create a new site</h1>
        <p className="text-muted-foreground">Choose a name and starting layout.</p>
      </div>
      <NewSiteForm />
    </div>
  );
}
