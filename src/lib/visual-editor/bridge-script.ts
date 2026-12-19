import { COMPUTED_STYLE_PROPERTIES } from "./schema";

export const VISUAL_EDITOR_MESSAGE_SOURCE = "bs-visual-editor";

function buildBridgeScript(): string {
  const properties = JSON.stringify(COMPUTED_STYLE_PROPERTIES);

  return `<script data-bs-visual-bridge>
(function () {
  if (window.__bsVisualEditorBridge) return;
  window.__bsVisualEditorBridge = true;
  var STYLE_PROPS = ${properties};
  var SOURCE = "${VISUAL_EDITOR_MESSAGE_SOURCE}";
  var active = false;
  var selectedEl = null;
  var hoveredEl = null;
  var liveStyle = null;

  function post(message) {
    try {
      message.source = SOURCE;
      window.parent.postMessage(message, "*");
    } catch (error) {}
  }

  function ensureLiveStyle() {
    if (liveStyle && liveStyle.isConnected) return liveStyle;
    liveStyle = document.createElement("style");
    liveStyle.setAttribute("data-bs-visual-live", "1");
    (document.head || document.documentElement).appendChild(liveStyle);
    return liveStyle;
  }

  function ensureRuntimeStyle() {
    if (document.getElementById("__bs-visual-runtime-style")) return;
    var style = document.createElement("style");
    style.id = "__bs-visual-runtime-style";
    style.textContent =
      "html.__bs-visual-active body * { cursor: crosshair !important; }" +
      "html.__bs-visual-active .__bs-visual-hover { outline: 1px dashed #818cf8 !important; outline-offset: 2px !important; }" +
      "html.__bs-visual-active .__bs-visual-selected { outline: 2px solid #6366f1 !important; outline-offset: 2px !important; }";
    (document.head || document.documentElement).appendChild(style);
  }

  function escapeIdent(value) {
    if (window.CSS && window.CSS.escape) return window.CSS.escape(value);
    return String(value).replace(/[^a-zA-Z0-9_-]/g, function (ch) {
      return "\\\\" + ch;
    });
  }

  function textOf(el) {
    return String(el.textContent || "").replace(/\\s+/g, " ").trim();
  }

  function describe(el) {
    var tag = el.tagName.toLowerCase();
    var text = textOf(el);
    var className = typeof el.className === "string" ? el.className.trim() : "";
    if (text) return tag + " · " + text.slice(0, 24);
    if (className) return tag + "." + className.split(/\\s+/)[0];
    return tag;
  }

  function selectorFor(el) {
    if (!el || el.nodeType !== 1) return "";
    var parts = [];
    var cur = el;
    while (cur && cur.nodeType === 1) {
      var tag = cur.tagName.toLowerCase();
      if (tag === "html") break;
      if (cur.id && document.querySelectorAll("#" + escapeIdent(cur.id)).length === 1) {
        parts.unshift("#" + escapeIdent(cur.id));
        break;
      }
      if (tag === "body") {
        parts.unshift("body");
        break;
      }
      var index = 1;
      var sibling = cur.previousElementSibling;
      while (sibling) {
        if (sibling.tagName === cur.tagName) index++;
        sibling = sibling.previousElementSibling;
      }
      parts.unshift(tag + ":nth-of-type(" + index + ")");
      cur = cur.parentElement;
    }
    return parts.join(" > ");
  }

  function detectKind(el) {
    var tag = el.tagName.toLowerCase();
    if (tag === "img" || tag === "svg" || tag === "picture" || tag === "canvas" || tag === "video") {
      return "image";
    }
    if (tag === "button" || el.getAttribute("role") === "button") return "button";
    if (tag === "input") {
      var type = String(el.getAttribute("type") || "text").toLowerCase();
      if (type === "button" || type === "submit" || type === "reset") return "button";
      return "generic";
    }
    if (tag === "a") {
      var computed = window.getComputedStyle(el);
      var bg = computed.backgroundColor;
      var className = typeof el.className === "string" ? el.className : "";
      var hasBackground = !!bg && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)";
      if (/\\b(btn|button|cta)\\b/i.test(className) || hasBackground) return "button";
      return "text";
    }
    if (/^h[1-6]$/.test(tag)) return "heading";
    if (
      tag === "p" ||
      tag === "span" ||
      tag === "li" ||
      tag === "label" ||
      tag === "blockquote" ||
      tag === "strong" ||
      tag === "em" ||
      tag === "small" ||
      tag === "figcaption" ||
      tag === "td" ||
      tag === "th"
    ) {
      return "text";
    }
    if (
      tag === "section" ||
      tag === "header" ||
      tag === "footer" ||
      tag === "nav" ||
      tag === "main" ||
      tag === "article" ||
      tag === "aside" ||
      tag === "form"
    ) {
      return "section";
    }
    if (tag === "div") return "container";
    return "generic";
  }

  function selectionInfo(el) {
    var computedStyle = window.getComputedStyle(el);
    var computed = {};
    for (var i = 0; i < STYLE_PROPS.length; i++) {
      var prop = STYLE_PROPS[i];
      computed[prop] = computedStyle.getPropertyValue(prop);
    }
    var ancestors = [];
    var parent = el.parentElement;
    while (
      parent &&
      parent.tagName.toLowerCase() !== "html" &&
      parent.tagName.toLowerCase() !== "body" &&
      ancestors.length < 8
    ) {
      ancestors.push({
        selector: selectorFor(parent),
        tag: parent.tagName.toLowerCase(),
        label: describe(parent),
      });
      parent = parent.parentElement;
    }
    return {
      selector: selectorFor(el),
      tag: el.tagName.toLowerCase(),
      kind: detectKind(el),
      label: describe(el),
      text: textOf(el).slice(0, 120),
      classes: typeof el.className === "string" ? el.className : "",
      ancestors: ancestors,
      computed: computed,
    };
  }

  function postSelection() {
    if (!selectedEl || !selectedEl.isConnected) return;
    post({ type: "selected", element: selectionInfo(selectedEl) });
  }

  function clearHover() {
    if (hoveredEl) {
      hoveredEl.classList.remove("__bs-visual-hover");
      hoveredEl = null;
    }
  }

  function selectElement(el) {
    if (selectedEl) selectedEl.classList.remove("__bs-visual-selected");
    selectedEl = el || null;
    if (!selectedEl) {
      post({ type: "deselected" });
      return;
    }
    selectedEl.classList.remove("__bs-visual-hover");
    selectedEl.classList.add("__bs-visual-selected");
    postSelection();
  }

  function setActive(next) {
    active = !!next;
    if (active) {
      ensureRuntimeStyle();
      document.documentElement.classList.add("__bs-visual-active");
    } else {
      document.documentElement.classList.remove("__bs-visual-active");
      clearHover();
      if (selectedEl) selectElement(null);
    }
  }

  function applyOverrides(overrides) {
    var saved = document.querySelectorAll("style[data-bs-visual]");
    for (var i = 0; i < saved.length; i++) {
      try {
        saved[i].disabled = true;
      } catch (error) {}
    }
    var rules = Array.isArray(overrides) ? overrides : [];
    var css = "";
    for (var r = 0; r < rules.length; r++) {
      var rule = rules[r];
      if (!rule || typeof rule.selector !== "string" || !rule.styles) continue;
      var decls = "";
      var keys = Object.keys(rule.styles);
      for (var k = 0; k < keys.length; k++) {
        var prop = keys[k];
        var value = rule.styles[prop];
        if (typeof value !== "string" || !value.trim()) continue;
        decls += prop + ": " + value + " !important; ";
      }
      if (decls) css += rule.selector + " { " + decls + " }\\n";
    }
    ensureLiveStyle().textContent = css;
    if (selectedEl && selectedEl.isConnected) postSelection();
  }

  document.addEventListener(
    "click",
    function (event) {
      if (!active) return;
      var target = event.target;
      if (!(target instanceof Element)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      var control = target.closest("a, button, [role='button'], input, select, textarea");
      var el = control || target;
      if (!el || el === document.body || el === document.documentElement) return;
      clearHover();
      selectElement(el);
    },
    true,
  );

  document.addEventListener(
    "mouseover",
    function (event) {
      if (!active) return;
      var target = event.target;
      if (!(target instanceof Element)) return;
      var control = target.closest("a, button, [role='button']");
      var el = control || target;
      if (!el || el === document.body || el === document.documentElement) return;
      if (hoveredEl && hoveredEl !== el) hoveredEl.classList.remove("__bs-visual-hover");
      hoveredEl = el;
      if (el !== selectedEl) el.classList.add("__bs-visual-hover");
    },
    true,
  );

  document.documentElement.addEventListener("mouseleave", clearHover);

  window.addEventListener("resize", function () {
    if (active && selectedEl) postSelection();
  });

  window.addEventListener("message", function (event) {
    if (event.source !== window.parent) return;
    var data = event.data;
    if (!data || data.source !== SOURCE) return;
    if (data.type === "set-active") {
      setActive(data.active);
    } else if (data.type === "set-overrides") {
      applyOverrides(data.overrides);
    } else if (data.type === "select-selector" && typeof data.selector === "string") {
      var el = null;
      try {
        el = document.querySelector(data.selector);
      } catch (error) {}
      if (el) {
        setActive(true);
        selectElement(el);
      }
    }
  });

  function announceReady() {
    post({ type: "ready" });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", announceReady);
  } else {
    announceReady();
  }
})();
</script>`;
}

/** Inject the visual editor bridge into a rendered preview document. */
export function injectVisualEditorBridge(srcDoc: string): string {
  const script = buildBridgeScript();
  const lower = srcDoc.toLowerCase();
  const index = lower.lastIndexOf("</body>");
  if (index >= 0) return `${srcDoc.slice(0, index)}${script}${srcDoc.slice(index)}`;
  return `${srcDoc}${script}`;
}
