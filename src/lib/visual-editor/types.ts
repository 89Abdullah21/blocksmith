export type VisualElementKind =
  | "button"
  | "heading"
  | "text"
  | "image"
  | "section"
  | "container"
  | "generic";

export interface VisualStyleRule {
  selector: string;
  styles: Record<string, string>;
}

export interface VisualTextRule {
  selector: string;
  text: string;
}

export interface VisualAncestor {
  selector: string;
  tag: string;
  label: string;
}

export interface VisualSelectedElement {
  selector: string;
  tag: string;
  kind: VisualElementKind;
  label: string;
  text: string;
  canEditText: boolean;
  classes: string;
  ancestors: VisualAncestor[];
  computed: Record<string, string>;
}

export type VisualStyleControl =
  | {
      kind: "color";
      property: string;
      label: string;
    }
  | {
      kind: "length";
      property: string;
      label: string;
      placeholder?: string;
    }
  | {
      kind: "text";
      property: string;
      label: string;
      placeholder?: string;
    }
  | {
      kind: "select";
      property: string;
      label: string;
      options: Array<{ label: string; value: string }>;
    }
  | {
      kind: "spacing";
      propertyPrefix: "padding" | "margin";
      label: string;
    };

export interface VisualStyleGroup {
  title: string;
  controls: VisualStyleControl[];
}
