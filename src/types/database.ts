import type { VisualOverrides } from "@/lib/visual-editor/types";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type ItemKind = "block" | "snippet";
export type BlockSlot =
  "header" | "hero" | "features" | "pricing" | "testimonials" | "cta" | "footer" | "other";
export type ItemVisibility = "private" | "unlisted" | "public";
export type ReportReason = "malicious_code" | "stolen_code" | "spam" | "inappropriate";
export type ReportStatus = "open" | "actioned" | "dismissed";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: ProfileInsert;
        Update: ProfileUpdate;
        Relationships: [];
      };
      categories: {
        Row: Category;
        Insert: CategoryInsert;
        Update: CategoryUpdate;
        Relationships: [];
      };
      items: {
        Row: Item;
        Insert: ItemInsert;
        Update: ItemUpdate;
        Relationships: [];
      };
      item_versions: {
        Row: ItemVersion;
        Insert: ItemVersionInsert;
        Update: Record<string, never>;
        Relationships: [];
      };
      saves: {
        Row: Save;
        Insert: SaveInsert;
        Update: SaveUpdate;
        Relationships: [];
      };
      likes: {
        Row: Like;
        Insert: LikeInsert;
        Update: Record<string, never>;
        Relationships: [];
      };
      favorites: {
        Row: Favorite;
        Insert: FavoriteInsert;
        Update: Record<string, never>;
        Relationships: [];
      };
      sites: {
        Row: Site;
        Insert: SiteInsert;
        Update: SiteUpdate;
        Relationships: [];
      };
      site_versions: {
        Row: SiteVersion;
        Insert: SiteVersionInsert;
        Update: Record<string, never>;
        Relationships: [];
      };
      reports: {
        Row: Report;
        Insert: ReportInsert;
        Update: ReportUpdate;
        Relationships: [];
      };
      recent_views: {
        Row: RecentView;
        Insert: RecentViewInsert;
        Update: RecentViewUpdate;
        Relationships: [];
      };
      notifications: {
        Row: Notification;
        Insert: NotificationInsert;
        Update: NotificationUpdate;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  is_admin: boolean;
  created_at: string;
  updated_at: string;
}
export interface ProfileInsert {
  id: string;
  username: string;
  display_name?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  is_admin?: boolean;
}
export interface ProfileUpdate {
  username?: string;
  display_name?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
}

export interface Category {
  id: string;
  owner_id: string | null;
  parent_id: string | null;
  name: string;
  kind_hint: ItemKind | null;
  position: number;
  created_at: string;
}
export interface CategoryInsert {
  id?: string;
  owner_id?: string | null;
  parent_id?: string | null;
  name: string;
  kind_hint?: ItemKind | null;
  position?: number;
}
export interface CategoryUpdate {
  name?: string;
  parent_id?: string | null;
  position?: number;
}

export interface Item {
  id: string;
  owner_id: string;
  kind: ItemKind;
  slot: BlockSlot | null;
  name: string;
  description: string | null;
  category_id: string | null;
  tags: string[];
  technologies: string[];
  visibility: ItemVisibility;
  license: string | null;
  current_version_id: string | null;
  forked_from_item_id: string | null;
  forked_from_version_id: string | null;
  is_starter: boolean;
  is_builder_ready: boolean;
  save_count: number;
  like_count: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface ItemInsert {
  id?: string;
  owner_id: string;
  kind: ItemKind;
  slot?: BlockSlot | null;
  name: string;
  description?: string | null;
  category_id?: string | null;
  tags?: string[];
  technologies?: string[];
  visibility?: ItemVisibility;
  license?: string | null;
  current_version_id?: string | null;
  forked_from_item_id?: string | null;
  forked_from_version_id?: string | null;
  is_starter?: boolean;
  is_builder_ready?: boolean;
}
export interface ItemUpdate {
  name?: string;
  description?: string | null;
  category_id?: string | null;
  tags?: string[];
  technologies?: string[];
  visibility?: ItemVisibility;
  license?: string | null;
  current_version_id?: string | null;
  is_builder_ready?: boolean;
  deleted_at?: string | null;
}

export interface ItemVersion {
  id: string;
  item_id: string;
  number: number;
  changelog: string;
  storage_prefix: string;
  file_manifest: FileManifestEntry[];
  block_json: BlockJson | null;
  created_by: string;
  created_at: string;
}
export interface ItemVersionInsert {
  id?: string;
  item_id: string;
  number: number;
  changelog: string;
  storage_prefix: string;
  file_manifest: FileManifestEntry[];
  block_json?: BlockJson | null;
  created_by: string;
}

export interface Save {
  user_id: string;
  item_id: string;
  pinned_version_id: string;
  created_at: string;
}
export interface SaveInsert {
  user_id: string;
  item_id: string;
  pinned_version_id: string;
}
export interface SaveUpdate {
  pinned_version_id?: string;
}

export interface Like {
  user_id: string;
  item_id: string;
  created_at: string;
}
export interface LikeInsert {
  user_id: string;
  item_id: string;
}

export interface Favorite {
  user_id: string;
  item_id: string;
  created_at: string;
}
export interface FavoriteInsert {
  user_id: string;
  item_id: string;
}

export interface Site {
  id: string;
  owner_id: string;
  name: string;
  theme: SiteTheme;
  sections: SiteSection[];
  current_version_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface SiteInsert {
  id?: string;
  owner_id: string;
  name: string;
  theme?: SiteTheme;
  sections?: SiteSection[];
  current_version_id?: string | null;
}
export interface SiteUpdate {
  name?: string;
  theme?: SiteTheme;
  sections?: SiteSection[];
  current_version_id?: string | null;
  deleted_at?: string | null;
}

export interface SiteVersion {
  id: string;
  site_id: string;
  number: number;
  changelog: string;
  theme: SiteTheme;
  sections: SiteSection[];
  created_by: string;
  created_at: string;
}
export interface SiteVersionInsert {
  id?: string;
  site_id: string;
  number: number;
  changelog: string;
  theme: SiteTheme;
  sections: SiteSection[];
  created_by: string;
}

export interface Report {
  id: string;
  item_id: string;
  reporter_id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  handled_by: string | null;
  created_at: string;
  updated_at: string;
}
export interface ReportInsert {
  id?: string;
  item_id: string;
  reporter_id: string;
  reason: ReportReason;
  details?: string | null;
  status?: ReportStatus;
}
export interface ReportUpdate {
  status?: ReportStatus;
  handled_by?: string | null;
}

export interface RecentView {
  user_id: string;
  item_id: string;
  viewed_at: string;
}
export interface RecentViewInsert {
  user_id: string;
  item_id: string;
}
export interface RecentViewUpdate {
  viewed_at?: string;
}

export type NotificationType = "like" | "save";

export interface Notification {
  id: string;
  user_id: string;
  actor_id: string;
  type: NotificationType;
  item_id: string | null;
  read_at: string | null;
  created_at: string;
}
export interface NotificationInsert {
  id?: string;
  user_id: string;
  actor_id: string;
  type: NotificationType;
  item_id?: string | null;
  read_at?: string | null;
}
export interface NotificationUpdate {
  read_at?: string | null;
}

export interface FileManifestEntry {
  path: string;
  size: number;
  sha256: string;
  mime: string;
}

export interface BlockFieldBase {
  key: string;
  label: string;
}

export interface BlockTextField extends BlockFieldBase {
  type: "text" | "textarea" | "url" | "color";
  default?: string;
}

export interface BlockImageField extends BlockFieldBase {
  type: "image";
  default?: { src: string; alt: string };
}

export interface BlockBooleanField extends BlockFieldBase {
  type: "boolean";
  default?: boolean;
}

export interface BlockSelectField extends BlockFieldBase {
  type: "select";
  options: Array<{ value: string; label: string }>;
  default?: string;
}

export interface BlockListField extends BlockFieldBase {
  type: "list";
  item: Array<BlockTextField | BlockSelectField>;
  max?: number;
  default?: Record<string, string>[];
}

export type BlockField =
  BlockTextField | BlockImageField | BlockBooleanField | BlockSelectField | BlockListField;

export interface BlockJson {
  standard: string;
  name: string;
  slot: BlockSlot;
  runtime: "html";
  description: string;
  tags: string[];
  fields: BlockField[];
}

export interface SiteTheme {
  primary: string;
  onPrimary: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  muted: string;
  line: string;
  fontHeading: string;
  fontBody: string;
  radius: string;
  logoText: string;
}

export interface SiteSection {
  id: string;
  slot: BlockSlot;
  itemId: string;
  versionId: string;
  hidden: boolean;
  content: Record<string, unknown>;
  /** Per-section visual style/text edits made in the site composer or builder. */
  visual?: VisualOverrides | null;
}
