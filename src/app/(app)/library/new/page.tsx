import { NewItemForm } from "@/components/library/new-item-form";

export const metadata = { title: "New Item" };

export default function NewItemPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">New Library Item</h1>
        <p className="text-muted-foreground">Upload files and add metadata for your new item.</p>
      </div>
      <NewItemForm />
    </div>
  );
}
