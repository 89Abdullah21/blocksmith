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
  var textRules = [];
  var textSnapshots = [];
  var SKIP_TEXT_TAGS = { SCRIPT: 1, STYLE: 1, SVG: 1, TEXTAREA: 1, TITLE: 1, NOSCRIPT: 1 };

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
    // Append to the body so live preview edits come after any baked site
    // section styles (which are rendered inside the body) and win the cascade.
    (document.body || document.head || document.documentElement).appendChild(liveStyle);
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

  function scopeFor(el) {
    if (!el || typeof el.closest !== "function") return null;
    return el.closest("[data-section-id]");
  }

  function tagIndexFor(el) {
    var index = 1;
    var sibling = el.previousElementSibling;
    while (sibling) {
      if (sibling.tagName === el.tagName) index++;
      sibling = sibling.previousElementSibling;
    }
    return index;
  }

  function selectorFor(el) {
    if (!el || el.nodeType !== 1) return "";
    var scope = scopeFor(el);
    if (scope) {
      var scopedParts = [];
      var scopedCur = el;
      while (scopedCur && scopedCur !== scope && scopedCur.nodeType === 1) {
        var scopedTag = scopedCur.tagName.toLowerCase();
        scopedParts.unshift(scopedTag + ":nth-of-type(" + tagIndexFor(scopedCur) + ")");
        scopedCur = scopedCur.parentElement;
      }
      if (scopedParts.length === 0) return ":scope";
      return ":scope > " + scopedParts.join(" > ");
    }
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

  function canEditText(el) {
    var tag = el.tagName.toLowerCase();
    if (
      tag === "img" ||
      tag === "svg" ||
      tag === "input" ||
      tag === "select" ||
      tag === "textarea" ||
      tag === "script" ||
      tag === "style" ||
      tag === "video" ||
      tag === "canvas" ||
      tag === "br" ||
      tag === "hr" ||
      tag === "source"
    ) {
      return false;
    }
    var kind = detectKind(el);
    if (kind === "image") return false;
    if (kind === "button" || kind === "heading" || kind === "text") return true;

    var children = el.children;
    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      var childTag = child.tagName.toLowerCase();
      if (childTag === "script" || childTag === "style") continue;
      if (String(child.textContent || "").trim()) return false;
    }
    return String(el.textContent || "").trim().length > 0;
  }

  function selectionInfo(el) {
    var computedStyle = window.getComputedStyle(el);
    var computed = {};
    for (var i = 0; i < STYLE_PROPS.length; i++) {
      var prop = STYLE_PROPS[i];
      computed[prop] = computedStyle.getPropertyValue(prop);
    }
    var ancestors = [];
    var scope = scopeFor(el);
    var parent = el.parentElement;
    while (
      parent &&
      parent !== scope &&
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
    var sectionId = scope ? String(scope.getAttribute("data-section-id") || "") : "";
    return {
      selector: selectorFor(el),
      sectionId: sectionId || undefined,
      tag: el.tagName.toLowerCase(),
      kind: detectKind(el),
      label: describe(el),
      text: textOf(el).slice(0, 2000),
      canEditText: canEditText(el),
      classes: typeof el.className === "string" ? el.className : "",
      ancestors: ancestors,
      computed: computed,
    };
  }

  function collectTextNodes(root) {
    var nodes = [];
    function walk(node) {
      for (var child = node.firstChild; child; child = child.nextSibling) {
        if (child.nodeType === 3) {
          nodes.push({ node: child, direct: child.parentNode === root });
          continue;
        }
        if (child.nodeType !== 1) continue;
        var tag = child.tagName.toUpperCase();
        if (SKIP_TEXT_TAGS[tag]) continue;
        walk(child);
      }
    }
    walk(root);
    return nodes;
  }

  function restoreTextSnapshots() {
    for (var i = textSnapshots.length - 1; i >= 0; i--) {
      var snap = textSnapshots[i];
      for (var j = 0; j < snap.nodes.length; j++) {
        snap.nodes[j].node.nodeValue = snap.nodes[j].value;
      }
      for (var k = 0; k < snap.added.length; k++) {
        var added = snap.added[k];
        if (added.parentNode) added.parentNode.removeChild(added);
      }
    }
    textSnapshots = [];
  }

  function setElementText(el, text) {
    var nodes = collectTextNodes(el);
    var snapshot = { nodes: [], added: [] };
    for (var i = 0; i < nodes.length; i++) {
      snapshot.nodes.push({ node: nodes[i].node, value: nodes[i].node.nodeValue || "" });
    }
    var first = null;
    var direct = null;
    var longest = null;
    var others = [];
    for (var j = 0; j < nodes.length; j++) {
      var item = nodes[j];
      var value = item.node.nodeValue || "";
      if (!/\\S/.test(value)) continue;
      if (!first) first = item.node;
      if (item.direct && !direct) direct = item.node;
      if (!longest || value.trim().length > (longest.nodeValue || "").trim().length) {
        longest = item.node;
      }
      others.push(item.node);
    }
    var target = direct || longest || first;
    others = [];
    for (var k = 0; k < nodes.length; k++) {
      var node = nodes[k].node;
      if (node !== target && /\\S/.test(node.nodeValue || "")) others.push(node);
    }
    if (target) {
      var original = target.nodeValue || "";
      var leadingMatch = original.match(/^\\s*/);
      var trailingMatch = original.match(/\\s*$/);
      var leading = leadingMatch ? leadingMatch[0] : "";
      var trailing = trailingMatch ? trailingMatch[0] : "";
      target.nodeValue = leading + text + trailing;
    } else {
      var created = document.createTextNode(text);
      el.appendChild(created);
      snapshot.added.push(created);
    }
    for (var m = 0; m < others.length; m++) {
      var other = others[m];
      var otherValue = other.nodeValue || "";
      var otherLeading = otherValue.match(/^\\s*/);
      var otherTrailing = otherValue.match(/\\s*$/);
      other.nodeValue = (otherLeading ? otherLeading[0] : "") + (otherTrailing ? otherTrailing[0] : "");
    }
    textSnapshots.push(snapshot);
  }

  function applyTextRules(rules) {
    restoreTextSnapshots();
    textRules = Array.isArray(rules) ? rules : [];
    for (var i = 0; i < textRules.length; i++) {
      var rule = textRules[i];
      if (!rule || typeof rule.selector !== "string" || typeof rule.text !== "string") continue;
      var el = null;
      try {
        el = document.querySelector(rule.selector);
      } catch (error) {}
      if (!el) continue;
      setElementText(el, rule.text);
    }
    if (selectedEl && selectedEl.isConnected) postSelection();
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

  function applyOverrides(overrides, keepStored) {
    var saved = document.querySelectorAll("style[data-bs-visual]");
    for (var i = 0; i < saved.length; i++) {
      try {
        saved[i].disabled = !keepStored;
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

  function elementForSelector(selector, sectionId) {
    if (typeof selector !== "string") return null;
    try {
      if (sectionId) {
        var wantedId = String(sectionId);
        var wrapper = null;
        var wrappers = document.querySelectorAll("[data-section-id]");
        for (var wi = 0; wi < wrappers.length; wi++) {
          if (wrappers[wi].getAttribute("data-section-id") === wantedId) {
            wrapper = wrappers[wi];
            break;
          }
        }
        if (!wrapper) return null;
        if (selector === ":scope") return wrapper;
        if (selector.indexOf(":scope > ") === 0) {
          return wrapper.querySelector(selector.slice(":scope > ".length));
        }
        if (selector.indexOf(":scope ") === 0) {
          return wrapper.querySelector(selector.slice(":scope ".length));
        }
        return wrapper.querySelector(selector);
      }
      return document.querySelector(selector);
    } catch (error) {
      return null;
    }
  }

  window.addEventListener("message", function (event) {
    if (event.source !== window.parent) return;
    var data = event.data;
    if (!data || data.source !== SOURCE) return;
    if (data.type === "set-active") {
      setActive(data.active);
    } else if (data.type === "set-overrides") {
      applyOverrides(data.overrides, data.keepStored === true);
    } else if (data.type === "set-text-overrides") {
      applyTextRules(data.texts);
    } else if (data.type === "select-selector") {
      var el = elementForSelector(data.selector, data.sectionId);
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
