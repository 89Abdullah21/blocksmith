import type {
  VisualElementKind,
  VisualStyleControl,
  VisualStyleGroup,
} from "./types";

const FONT_WEIGHT_OPTIONS = [
  { label: "Light (300)", value: "300" },
  { label: "Normal (400)", value: "400" },
  { label: "Medium (500)", value: "500" },
  { label: "Semibold (600)", value: "600" },
  { label: "Bold (700)", value: "700" },
  { label: "Extrabold (800)", value: "800" },
];

const TEXT_ALIGN_OPTIONS = [
  { label: "Left", value: "left" },
  { label: "Center", value: "center" },
  { label: "Right", value: "right" },
  { label: "Justify", value: "justify" },
];

const TEXT_TRANSFORM_OPTIONS = [
  { label: "None", value: "none" },
  { label: "Uppercase", value: "uppercase" },
  { label: "Lowercase", value: "lowercase" },
  { label: "Capitalize", value: "capitalize" },
];

const BORDER_STYLE_OPTIONS = [
  { label: "None", value: "none" },
  { label: "Solid", value: "solid" },
  { label: "Dashed", value: "dashed" },
  { label: "Dotted", value: "dotted" },
  { label: "Double", value: "double" },
];

const OBJECT_FIT_OPTIONS = [
  { label: "Fill", value: "fill" },
  { label: "Contain", value: "contain" },
  { label: "Cover", value: "cover" },
  { label: "None", value: "none" },
  { label: "Scale down", value: "scale-down" },
];

function colorsGroup(): VisualStyleGroup {
  return {
    title: "Colors",
    controls: [
      { kind: "color", property: "background-color", label: "Background color" },
      { kind: "color", property: "color", label: "Text color" },
    ],
  };
}

function borderGroup(options: { includeRadius?: boolean; includeShadow?: boolean } = {}): VisualStyleGroup {
  const controls: VisualStyleControl[] = [];
  if (options.includeRadius !== false) {
    controls.push({ kind: "length", property: "border-radius", label: "Border radius", placeholder: "12px" });
  }
  controls.push(
    { kind: "length", property: "border-width", label: "Border width", placeholder: "0px" },
    { kind: "select", property: "border-style", label: "Border style", options: BORDER_STYLE_OPTIONS },
    { kind: "color", property: "border-color", label: "Border color" },
  );
  if (options.includeShadow !== false) {
    controls.push({
      kind: "text",
      property: "box-shadow",
      label: "Box shadow",
      placeholder: "0 10px 30px rgba(0,0,0,.15)",
    });
  }
  return { title: "Border & effects", controls };
}

function spacingGroup(options: { includePadding?: boolean; includeMargin?: boolean } = {}): VisualStyleGroup {
  const controls: VisualStyleControl[] = [];
  if (options.includePadding !== false) {
    controls.push({ kind: "spacing", propertyPrefix: "padding", label: "Padding" });
  }
  if (options.includeMargin !== false) {
    controls.push({ kind: "spacing", propertyPrefix: "margin", label: "Margin" });
  }
  return { title: "Spacing", controls };
}

function typographyGroup(options: {
  includeWeight?: boolean;
  includeLineHeight?: boolean;
  includeLetterSpacing?: boolean;
  includeTransform?: boolean;
  includeAlign?: boolean;
} = {}): VisualStyleGroup {
  const controls: VisualStyleControl[] = [
    { kind: "length", property: "font-size", label: "Font size", placeholder: "16px" },
  ];
  if (options.includeWeight !== false) {
    controls.push({ kind: "select", property: "font-weight", label: "Font weight", options: FONT_WEIGHT_OPTIONS });
  }
  if (options.includeLineHeight !== false) {
    controls.push({ kind: "text", property: "line-height", label: "Line height", placeholder: "1.5" });
  }
  if (options.includeLetterSpacing !== false) {
    controls.push({ kind: "length", property: "letter-spacing", label: "Letter spacing", placeholder: "0px" });
  }
  if (options.includeTransform !== false) {
    controls.push({ kind: "select", property: "text-transform", label: "Text transform", options: TEXT_TRANSFORM_OPTIONS });
  }
  if (options.includeAlign !== false) {
    controls.push({ kind: "select", property: "text-align", label: "Text align", options: TEXT_ALIGN_OPTIONS });
  }
  return { title: "Typography", controls };
}

function layoutGroup(options: { includeGap?: boolean } = {}): VisualStyleGroup {
  const controls: VisualStyleControl[] = [
    { kind: "length", property: "max-width", label: "Max width", placeholder: "1200px" },
    { kind: "length", property: "width", label: "Width", placeholder: "auto" },
  ];
  if (options.includeGap !== false) {
    controls.push({ kind: "length", property: "gap", label: "Gap", placeholder: "16px" });
  }
  controls.push({ kind: "select", property: "text-align", label: "Text align", options: TEXT_ALIGN_OPTIONS });
  return { title: "Layout", controls };
}

/** Style groups shown in the visual editor for each kind of selected element. */
export function getStyleGroups(kind: VisualElementKind): VisualStyleGroup[] {
  switch (kind) {
    case "button":
      return [
        colorsGroup(),
        {
          title: "Border & effects",
          controls: [
            { kind: "length", property: "border-radius", label: "Border radius", placeholder: "8px" },
            { kind: "length", property: "border-width", label: "Border width", placeholder: "0px" },
            { kind: "select", property: "border-style", label: "Border style", options: BORDER_STYLE_OPTIONS },
            { kind: "color", property: "border-color", label: "Border color" },
            {
              kind: "text",
              property: "box-shadow",
              label: "Box shadow",
              placeholder: "0 10px 30px rgba(0,0,0,.15)",
            },
          ],
        },
        typographyGroup(),
        spacingGroup(),
      ];
    case "section":
      return [
        colorsGroup(),
        spacingGroup(),
        borderGroup(),
        layoutGroup(),
        typographyGroup(),
      ];
    case "container":
      return [
        colorsGroup(),
        spacingGroup(),
        borderGroup(),
        layoutGroup(),
        typographyGroup(),
      ];
    case "heading":
      return [
        colorsGroup(),
        typographyGroup(),
        spacingGroup(),
        borderGroup(),
      ];
    case "text":
      return [
        colorsGroup(),
        typographyGroup({ includeLineHeight: true, includeLetterSpacing: true }),
        spacingGroup(),
        borderGroup({ includeShadow: false }),
      ];
    case "image":
      return [
        {
          title: "Image",
          controls: [
            { kind: "length", property: "border-radius", label: "Border radius", placeholder: "12px" },
            { kind: "length", property: "width", label: "Width", placeholder: "100%" },
            { kind: "length", property: "max-width", label: "Max width", placeholder: "600px" },
            { kind: "length", property: "height", label: "Height", placeholder: "auto" },
            { kind: "select", property: "object-fit", label: "Object fit", options: OBJECT_FIT_OPTIONS },
            { kind: "text", property: "opacity", label: "Opacity", placeholder: "1" },
          ],
        },
        borderGroup(),
        spacingGroup(),
      ];
    case "generic":
    default:
      return [
        colorsGroup(),
        typographyGroup(),
        spacingGroup(),
        borderGroup(),
        layoutGroup(),
      ];
  }
}

const SPACING_PROPERTIES = [
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
];

/** All computed CSS properties requested from the preview iframe. */
export const COMPUTED_STYLE_PROPERTIES: string[] = Array.from(
  new Set([
    "background-color",
    "color",
    "border-radius",
    "border-width",
    "border-style",
    "border-color",
    "box-shadow",
    "font-size",
    "font-weight",
    "line-height",
    "letter-spacing",
    "text-transform",
    "text-align",
    "max-width",
    "width",
    "height",
    "gap",
    "object-fit",
    "opacity",
    ...SPACING_PROPERTIES,
  ]),
);

/** CSS properties the visual editor is allowed to write and save. */
export const VISUAL_STYLE_PROPERTIES = new Set([
  "background-color",
  "color",
  "border-radius",
  "border-width",
  "border-style",
  "border-color",
  "box-shadow",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "text-transform",
  "text-align",
  "max-width",
  "width",
  "height",
  "gap",
  "object-fit",
  "opacity",
  ...SPACING_PROPERTIES,
]);

/** The HTML entry file whose override block receives visual edits. */
export function isVisualEditableHtmlPath(path: string): boolean {
  return path === "block.html" || path === "index.html";
}
