import { LINK_BLOCKED_TAGS, LINK_STYLE } from "./links";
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
  var linkRules = [];
  var linkSnapshots = [];
  var linkSelection = null;
  var LINK_BLOCKED = ${JSON.stringify(LINK_BLOCKED_TAGS)};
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

  function classNameOf(el) {
    var raw = typeof el.className === "string" ? el.className : "";
    return raw
      .split(/\\s+/)
      .filter(function (name) {
        return name && name.indexOf("__bs-visual-") !== 0;
      })
      .join(" ");
  }

  function textOf(el) {
    return String(el.textContent || "").replace(/\\s+/g, " ").trim();
  }

  function describe(el) {
    var tag = el.tagName.toLowerCase();
    var text = textOf(el);
    var className = classNameOf(el);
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
      if (childTag === "script" || childTag === "style" || childTag === "bs-link") continue;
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
      classes: classNameOf(el),
      ancestors: ancestors,
      computed: computed,
      linkMode: linkModeFor(el),
      href: el.getAttribute("href") || undefined,
      linkText: linkSelection ? linkSelection.text : undefined,
      linkOccurrence: linkSelection ? linkSelection.occurrence : undefined,
    };
  }

  // ---- Page structure (outline) ----

  var SKIP_STRUCTURE_TAGS = {
    script: 1, style: 1, link: 1, meta: 1, title: 1, base: 1,
    noscript: 1, template: 1, br: 1, wbr: 1, source: 1, track: 1, param: 1, "bs-link": 1
  };
  var MAX_STRUCTURE_NODES = 3000;
  var structureObserver = null;
  var structureTimer = null;
  var lastStructure = "";

  function contentChildren(el) {
    var result = [];
    for (var i = 0; i < el.children.length; i++) {
      if (!SKIP_STRUCTURE_TAGS[el.children[i].tagName.toLowerCase()]) result.push(el.children[i]);
    }
    return result;
  }

  function structureDetail(el, kind, childCount) {
    var isLeaf = childCount === 0;
    if (kind === "heading" || kind === "button" || kind === "text" || isLeaf) {
      var text = textOf(el) || el.getAttribute("aria-label") || "";
      if (!text && kind === "image") text = el.getAttribute("alt") || "";
      if (!text) text = el.getAttribute("placeholder") || el.getAttribute("value") || "";
      if (text) return text.slice(0, 60);
    }
    if (el.id) return "#" + el.id;
    var className = classNameOf(el);
    return className ? "." + className.split(" ")[0] : "";
  }

  function structureNode(el, sectionId, budget) {
    budget.left--;
    var tag = el.tagName.toLowerCase();
    var kind = detectKind(el);
    var childEls = tag === "svg" ? [] : contentChildren(el);
    var children = [];
    for (var i = 0; i < childEls.length && budget.left > 0; i++) {
      children.push(structureNode(childEls[i], sectionId, budget));
    }
    return {
      selector: selectorFor(el),
      sectionId: sectionId || undefined,
      tag: tag,
      kind: kind,
      detail: structureDetail(el, kind, childEls.length),
      selectable: true,
      children: children
    };
  }

  function buildStructure() {
    var budget = { left: MAX_STRUCTURE_NODES };
    var wrappers = document.querySelectorAll("[data-section-id]");
    var nodes = [];
    var i;
    if (wrappers.length === 0) {
      var roots = document.body ? contentChildren(document.body) : [];
      for (i = 0; i < roots.length && budget.left > 0; i++) {
        nodes.push(structureNode(roots[i], "", budget));
      }
      return nodes;
    }
    for (i = 0; i < wrappers.length; i++) {
      var sectionId = String(wrappers[i].getAttribute("data-section-id") || "");
      var children = [];
      var childEls = contentChildren(wrappers[i]);
      for (var j = 0; j < childEls.length && budget.left > 0; j++) {
        children.push(structureNode(childEls[j], sectionId, budget));
      }
      if (children.length === 1) {
        children[0].isSection = true;
        nodes.push(children[0]);
      } else {
        // The wrapper only exists in the preview, so it groups but is not editable.
        nodes.push({
          selector: ":scope",
          sectionId: sectionId,
          tag: "",
          kind: "section",
          detail: "",
          isSection: true,
          selectable: false,
          children: children
        });
      }
    }
    return nodes;
  }

  function postStructure() {
    var nodes = buildStructure();
    var serialized = JSON.stringify(nodes);
    if (serialized === lastStructure) return;
    lastStructure = serialized;
    post({ type: "structure", nodes: nodes });
  }

  function scheduleStructure() {
    if (structureTimer) return;
    structureTimer = setTimeout(function () {
      structureTimer = null;
      if (active) postStructure();
    }, 200);
  }

  function watchStructure(enabled) {
    if (!enabled) {
      if (structureObserver) structureObserver.disconnect();
      structureObserver = null;
      return;
    }
    postStructure();
    if (structureObserver || !document.body || !window.MutationObserver) return;
    structureObserver = new MutationObserver(scheduleStructure);
    structureObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  // Section wrappers are not part of the exported page: edit their content root.
  function editableTarget(el) {
    if (el && el.hasAttribute("data-section-id")) return contentChildren(el)[0] || null;
    return el;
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

  // ---- Links ----

  function linkModeFor(el) {
    var tag = el.tagName.toLowerCase();
    if (tag === "a") return "anchor";
    if (tag === "button") return "button";
    if (el.closest("a, button")) return "inside";
    return canEditText(el) ? "text" : "none";
  }

  // Runs of uninterrupted text inside an element. Links added by the editor do
  // not interrupt a run, so matches are counted the same with or without them.
  function textRuns(root) {
    var runs = [];
    var run = null;
    function walk(node) {
      for (var child = node.firstChild; child; child = child.nextSibling) {
        if (child.nodeType === 3) {
          if (!run) {
            run = { text: "", parts: [] };
            runs.push(run);
          }
          run.parts.push({ node: child, start: run.text.length });
          run.text += child.nodeValue || "";
          continue;
        }
        if (child.nodeType !== 1) {
          run = null;
          continue;
        }
        var tag = child.tagName.toLowerCase();
        if (tag === "bs-link" || node.nodeName.toLowerCase() === "bs-link") {
          walk(child);
          continue;
        }
        run = null;
        if (LINK_BLOCKED.indexOf(tag) >= 0) continue;
        walk(child);
        run = null;
      }
    }
    walk(root);
    return runs;
  }

  function phraseMatches(text, phrase) {
    var source = phrase
      .split(" ")
      .map(function (word) {
        return word.replace(/[.*+?^$()|[\\]{}\\\\\\/-]/g, "\\\\$&");
      })
      .join("\\\\s+");
    var pattern = new RegExp(source, "g");
    var found = [];
    var match;
    while (phrase && (match = pattern.exec(text))) {
      found.push({ start: match.index, end: match.index + match[0].length });
    }
    return found;
  }

  // The words highlighted inside el, and which match of those words they are.
  function readLinkSelection(el) {
    var selection = window.getSelection ? window.getSelection() : null;
    if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
    var range = selection.getRangeAt(0);
    if (!el.contains(range.startContainer)) return null;
    var raw = range.toString();
    var phrase = raw.replace(/\\s+/g, " ").trim();
    if (!phrase || phrase.length > 300) return null;
    var leading = raw.length - raw.replace(/^\\s+/, "").length;
    var count = 0;
    var runs = textRuns(el);
    for (var i = 0; i < runs.length; i++) {
      var matches = phraseMatches(runs[i].text, phrase);
      var offset = -1;
      for (var p = 0; p < runs[i].parts.length; p++) {
        if (runs[i].parts[p].node === range.startContainer) {
          offset = runs[i].parts[p].start + range.startOffset + leading;
        }
      }
      if (offset < 0) {
        count += matches.length;
        continue;
      }
      for (var m = 0; m < matches.length; m++) {
        if (matches[m].start === offset) return { text: phrase, occurrence: count + m };
      }
      break;
    }
    return { text: phrase, occurrence: -1 };
  }

  function restoreLinks() {
    for (var i = linkSnapshots.length - 1; i >= 0; i--) linkSnapshots[i]();
    linkSnapshots = [];
  }

  function setLinkAttributes(anchor, rule) {
    anchor.setAttribute("href", rule.href);
    if (rule.newTab) anchor.setAttribute("target", "_blank");
    else anchor.removeAttribute("target");
  }

  function linkExistingAnchor(anchor, rule) {
    var href = anchor.getAttribute("href");
    var target = anchor.getAttribute("target");
    linkSnapshots.push(function () {
      if (href === null) anchor.removeAttribute("href");
      else anchor.setAttribute("href", href);
      if (target === null) anchor.removeAttribute("target");
      else anchor.setAttribute("target", target);
    });
    setLinkAttributes(anchor, rule);
  }

  // Ranges must be handed over last to first so node keeps its leading text.
  function wrapLink(node, start, end, rule) {
    var value = node.nodeValue;
    var after = node.splitText(end);
    var middle = node.splitText(start);
    var wrapper = document.createElement("bs-link");
    var anchor = document.createElement("a");
    setLinkAttributes(anchor, rule);
    anchor.setAttribute("style", "${LINK_STYLE}");
    anchor.appendChild(middle);
    wrapper.appendChild(anchor);
    after.parentNode.insertBefore(wrapper, after);
    linkSnapshots.push(function () {
      if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
      if (after.parentNode) after.parentNode.removeChild(after);
      node.nodeValue = value;
    });
  }

  function linkText(el, rules) {
    var runs = textRuns(el);
    var ranges = [];
    function add(node, start, end, rule) {
      for (var i = 0; i < ranges.length; i++) {
        if (ranges[i].node === node && start < ranges[i].end && end > ranges[i].start) return;
      }
      ranges.push({ node: node, start: start, end: end, rule: rule });
    }
    // The newest rule wins where two links overlap.
    for (var r = rules.length - 1; r >= 0; r--) {
      var rule = rules[r];
      var seen = 0;
      for (var i = 0; i < runs.length; i++) {
        var parts = runs[i].parts;
        if (!rule.text) {
          for (var p = 0; p < parts.length; p++) {
            var value = parts[p].node.nodeValue || "";
            var trimmed = value.trim();
            var from = value.indexOf(trimmed);
            if (trimmed) add(parts[p].node, from, from + trimmed.length, rule);
          }
          continue;
        }
        var matches = phraseMatches(runs[i].text, rule.text);
        var match = matches[rule.occurrence - seen];
        seen += matches.length;
        if (!match) continue;
        for (var q = 0; q < parts.length; q++) {
          var length = (parts[q].node.nodeValue || "").length;
          var start = match.start - parts[q].start;
          var end = match.end - parts[q].start;
          if (start >= 0 && end <= length) add(parts[q].node, start, end, rule);
        }
        break;
      }
    }
    ranges.sort(function (a, b) {
      return b.start - a.start;
    });
    for (var k = 0; k < ranges.length; k++) {
      wrapLink(ranges[k].node, ranges[k].start, ranges[k].end, ranges[k].rule);
    }
  }

  function renderLinks() {
    var bySelector = {};
    for (var i = 0; i < linkRules.length; i++) {
      var rule = linkRules[i];
      if (!rule || typeof rule.selector !== "string" || typeof rule.text !== "string") continue;
      (bySelector[rule.selector] = bySelector[rule.selector] || []).push(rule);
    }
    Object.keys(bySelector).forEach(function (selector) {
      var el = elementForSelector(selector);
      if (!el) return;
      var rules = bySelector[selector];
      var mode = linkModeFor(el);
      if (mode === "anchor") linkExistingAnchor(el, rules[rules.length - 1]);
      else if (mode === "text") linkText(el, rules);
    });
  }

  function applyLinkRules(rules) {
    restoreLinks();
    linkRules = Array.isArray(rules) ? rules : [];
    renderLinks();
    if (selectedEl && selectedEl.isConnected) postSelection();
  }

  // Added links are edited through the element that contains them.
  function outsideAddedLink(target) {
    var link = target.closest("bs-link");
    return link && link.parentElement ? link.parentElement : target;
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
    restoreLinks();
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
    renderLinks();
    if (selectedEl && selectedEl.isConnected) postSelection();
  }

  // isNew separates a fresh selection from a refresh of the current one.
  function postSelection(isNew) {
    if (!selectedEl || !selectedEl.isConnected) return;
    post({ type: "selected", element: selectionInfo(selectedEl), isNew: isNew === true });
  }

  function clearHover() {
    if (hoveredEl) {
      hoveredEl.classList.remove("__bs-visual-hover");
      hoveredEl = null;
    }
  }

  function hoverElement(el) {
    if (hoveredEl === el) return;
    clearHover();
    if (!el) return;
    hoveredEl = el;
    if (el !== selectedEl) el.classList.add("__bs-visual-hover");
  }

  function selectElement(el, highlighted) {
    linkSelection = highlighted || null;
    if (selectedEl) selectedEl.classList.remove("__bs-visual-selected");
    selectedEl = el || null;
    if (!selectedEl) {
      post({ type: "deselected" });
      return;
    }
    selectedEl.classList.remove("__bs-visual-hover");
    selectedEl.classList.add("__bs-visual-selected");
    postSelection(true);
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
    watchStructure(active);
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
      target = outsideAddedLink(target);
      var control = target.closest("a, button, [role='button'], input, select, textarea");
      var el = control || target;
      if (!el || el === document.body || el === document.documentElement) return;
      el = editableTarget(el);
      if (!el) return;
      clearHover();
      selectElement(el, readLinkSelection(el));
    },
    true,
  );

  document.addEventListener(
    "mouseover",
    function (event) {
      if (!active) return;
      var target = event.target;
      if (!(target instanceof Element)) return;
      target = outsideAddedLink(target);
      var control = target.closest("a, button, [role='button']");
      var el = control || target;
      if (!el || el === document.body || el === document.documentElement) return;
      hoverElement(editableTarget(el));
    },
    true,
  );

  // Dragging must always highlight text, never start the browser's own
  // drag-and-drop of a link, an image or text that is already highlighted.
  document.addEventListener(
    "mousedown",
    function (event) {
      if (!active || event.detail > 1 || event.shiftKey) return;
      var selection = window.getSelection ? window.getSelection() : null;
      if (selection) selection.removeAllRanges();
    },
    true,
  );
  document.addEventListener(
    "dragstart",
    function (event) {
      if (active) event.preventDefault();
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
    } else if (data.type === "set-links") {
      applyLinkRules(data.links);
    } else if (data.type === "select-selector") {
      var el = editableTarget(elementForSelector(data.selector, data.sectionId));
      if (el) {
        if (!active) setActive(true);
        clearHover();
        selectElement(el);
        if (data.scroll) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } else if (data.type === "hover-selector") {
      hoverElement(active ? elementForSelector(data.selector, data.sectionId) : null);
    } else if (data.type === "scroll-to-selector") {
      var scrollTarget = elementForSelector(data.selector, data.sectionId);
      if (scrollTarget) scrollTarget.scrollIntoView({ behavior: "smooth", block: "start" });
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
