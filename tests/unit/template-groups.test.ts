import { describe, it, expect } from "vitest";
import {
  TEMPLATE_GROUP_ORDER,
  resolveTemplateGroup,
} from "@/lib/sites/template-groups";

const base = {
  kind: "block" as const,
  slot: null as string | null,
  name: "",
  description: null as string | null,
  tags: [] as string[],
};

describe("resolveTemplateGroup", () => {
  it("uses explicit block slots first", () => {
    expect(resolveTemplateGroup({ ...base, slot: "header", name: "Carousel" })).toBe("header");
    expect(resolveTemplateGroup({ ...base, slot: "pricing", name: "Plans" })).toBe("pricing");
  });

  it("places un-slotted snippets in snippets", () => {
    expect(resolveTemplateGroup({ ...base, kind: "snippet" })).toBe("snippet");
  });

  it("infers pagination and carousel from names, descriptions, and tags", () => {
    expect(resolveTemplateGroup({ ...base, slot: "other", name: "Page numbers" })).toBe(
      "pagination",
    );
    expect(
      resolveTemplateGroup({ ...base, slot: "other", name: "Image slider", tags: ["gallery"] }),
    ).toBe("carousel");
    expect(
      resolveTemplateGroup({ ...base, slot: null, description: "A pricing table with 3 plans" }),
    ).toBe("pricing");
  });

  it("falls back to other blocks", () => {
    expect(resolveTemplateGroup({ ...base, slot: "other", name: "Mystery block" })).toBe("other");
  });

  it("orders headers before hero, pagination, carousels, and pricing", () => {
    const order = [...TEMPLATE_GROUP_ORDER];
    expect(order.indexOf("header")).toBeLessThan(order.indexOf("hero"));
    expect(order.indexOf("hero")).toBeLessThan(order.indexOf("pagination"));
    expect(order.indexOf("pagination")).toBeLessThan(order.indexOf("carousel"));
    expect(order.indexOf("carousel")).toBeLessThan(order.indexOf("pricing"));
  });
});
