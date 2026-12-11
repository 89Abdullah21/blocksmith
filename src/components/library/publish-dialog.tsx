"use client";

import * as React from "react";
import { useActionState } from "react";
import { Globe, X, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { publishItemAction } from "@/app/actions/community";
import { LICENSES } from "@/lib/constants";

interface PublishDialogProps {
  itemId: string;
  currentVisibility: string;
  onClose: () => void;
}

export function PublishDialog({ itemId, currentVisibility, onClose }: PublishDialogProps) {
  const [visibility, setVisibility] = React.useState(
    currentVisibility === "public" ? "public" : "public",
  );
  const [license, setLicense] = React.useState("MIT");
  const [state, action, pending] = useActionState(publishItemAction, {});

  React.useEffect(() => {
    if (!state.error && state.warnings !== undefined && !pending) {
      onClose();
    }
  }, [state, pending, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative mx-4 w-full max-w-md rounded-xl bg-card border shadow-xl p-6">
        <button onClick={onClose} className="absolute right-4 top-4 text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-2 mb-1">
          <Globe className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-bold">Publish item</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-6">
          Make this item visible to the community.
        </p>

        {state.error && (
          <div className="mb-4 rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {state.error}
          </div>
        )}

        {state.warnings && state.warnings.length > 0 && (
          <div className="mb-4 rounded-md bg-yellow-50 dark:bg-yellow-900/10 px-3 py-2">
            {state.warnings.map((w, i) => (
              <p key={i} className="text-xs text-yellow-700 dark:text-yellow-400 flex gap-1">
                <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />{w}
              </p>
            ))}
          </div>
        )}

        <form action={action} className="space-y-4">
          <input type="hidden" name="itemId" value={itemId} />
          <input type="hidden" name="visibility" value={visibility} />
          <input type="hidden" name="license" value={license} />

          <div className="space-y-1.5">
            <Label>Visibility</Label>
            <Select value={visibility} onValueChange={setVisibility}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="public">Public — visible to everyone</SelectItem>
                <SelectItem value="unlisted">Unlisted — only via direct link</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>License</Label>
            <Select value={license} onValueChange={setLicense}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LICENSES.map((l) => (
                  <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Publishing…" : "Publish"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
