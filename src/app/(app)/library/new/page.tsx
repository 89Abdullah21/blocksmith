import { redirect } from "next/navigation";
import { NewItemForm } from "@/components/library/new-item-form";
import { createClient, getClaimsUser } from "@/lib/supabase/server";

export const metadata = { title: "New Item" };

export default async function NewItemPage() {
  const supabase = await createClient();
  const user = await getClaimsUser(supabase);
  if (!user) redirect("/login");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">New Library Item</h1>
        <p className="text-muted-foreground">
          Upload files and add metadata for your new item. Files are saved to the template
          immediately and stay attached to it.
        </p>
      </div>
      <NewItemForm userId={user.id} />
    </div>
  );
}
