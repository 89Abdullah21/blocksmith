"use client";

import * as React from "react";

/** How far down the viewport the tip of the line sits while scrolling. */
const TIP_POSITION = 0.62;
/** Time constant (ms) for the tip easing towards the scroll position. */
const EASE_MS = 110;
/** Distance between the samples used to map a vertical position to a path length. */
const SAMPLE_STEP = 6;

interface Point {
  x: number;
  y: number;
}

/** S-curve that leaves and arrives vertically, so consecutive segments join smoothly. */
function curveTo(from: Point, to: Point) {
  const k = (to.y - from.y) * 0.62;
  return `C${from.x} ${from.y + k} ${to.x} ${to.y - k} ${to.x} ${to.y}`;
}

/**
 * Builds the path from the `data-path-side` / `data-path-end` markers inside
 * `root`. The line runs down the page margin beside each marked block and only
 * crosses the page in the gaps between blocks, keeping it clear of the copy.
 */
function buildPath(root: HTMLElement) {
  const bounds = root.getBoundingClientRect();
  const stops = Array.from(root.querySelectorAll<HTMLElement>("[data-path-side]"));
  const end = root.querySelector<HTMLElement>("[data-path-end]");
  if (!stops.length || !end) return null;

  // Start behind the sticky header so the line appears to grow out of it.
  let cursor: Point = { x: bounds.width / 2, y: -40 };
  let d = `M${cursor.x} ${cursor.y}`;

  for (const stop of stops) {
    const rect = stop.getBoundingClientRect();
    const gutter = rect.left - bounds.left + parseFloat(getComputedStyle(stop).paddingLeft);
    const inset = gutter - Math.min(gutter / 2, 72);
    const x = stop.dataset["pathSide"] === "left" ? inset : bounds.width - inset;
    const trim = Math.min(48, rect.height / 4);
    const enter = { x, y: rect.top - bounds.top + trim };
    const exit = { x, y: rect.bottom - bounds.top - trim };

    d += ` ${curveTo(cursor, enter)} L${exit.x} ${exit.y}`;
    cursor = exit;
  }

  const endRect = end.getBoundingClientRect();
  d += ` ${curveTo(cursor, {
    x: endRect.left - bounds.left + endRect.width / 2,
    y: endRect.top - bounds.top - 14,
  })}`;
  return d;
}

/** Decorative line that draws itself behind `children` as the page is scrolled. */
export function ScrollPath({ children }: { children: React.ReactNode }) {
  const gradientId = React.useId();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<SVGPathElement>(null);
  const lineRef = React.useRef<SVGPathElement>(null);
  const dotRef = React.useRef<SVGCircleElement>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    const line = lineRef.current;
    const dot = dotRef.current;
    if (!root || !track || !line || !dot) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let total = 0;
    let samples: number[] = []; // samples[i] = y at length i * SAMPLE_STEP
    let current = 0;
    let frame = 0;
    let lastTime = 0;

    const targetLength = () => {
      const doc = document.documentElement;
      // Tall viewports can run out of scroll before the tip reaches the end.
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= doc.scrollHeight - 2) {
        return total;
      }
      const y = window.innerHeight * TIP_POSITION - root.getBoundingClientRect().top;
      let low = 0;
      let high = samples.length;
      while (low < high) {
        const mid = (low + high) >> 1;
        if ((samples[mid] ?? Infinity) < y) low = mid + 1;
        else high = mid;
      }
      return Math.min(total, low * SAMPLE_STEP);
    };

    const draw = () => {
      line.style.strokeDasharray = `${current} ${total + 10}`;
      const tip = line.getPointAtLength(current);
      dot.setAttribute("cx", String(tip.x));
      dot.setAttribute("cy", String(tip.y));
      line.style.opacity = "1";
      dot.style.opacity = reducedMotion.matches ? "0" : "1";
    };

    const tick = (time: number) => {
      frame = 0;
      if (!total) return;

      const target = targetLength();

      if (reducedMotion.matches) {
        // Follow the scroll position without easing. Jumping straight to the
        // end here made the line look fully drawn on devices that enable
        // "reduce motion" (common on phones), even at the top of the page.
        current = target;
        draw();
        return;
      }

      const elapsed = lastTime ? Math.min(time - lastTime, 64) : 16;
      const distance = target - current;
      const settled = Math.abs(distance) < 0.5;
      current = settled ? target : current + distance * (1 - Math.exp(-elapsed / EASE_MS));
      draw();

      lastTime = settled ? 0 : time;
      if (!settled) frame = requestAnimationFrame(tick);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const layout = () => {
      const d = buildPath(root);
      if (!d) return;
      const progress = total ? current / total : 0;
      track.setAttribute("d", d);
      line.setAttribute("d", d);
      total = line.getTotalLength();
      current = progress * total;
      samples = [];
      for (let length = 0; length <= total; length += SAMPLE_STEP) {
        samples.push(line.getPointAtLength(length).y);
      }
      schedule();
    };

    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(root);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reducedMotion.addEventListener("change", schedule);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reducedMotion.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <div ref={rootRef} className="relative isolate">
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full overflow-visible"
        fill="none"
        strokeLinecap="round"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4f46e5" />
            <stop offset="0.5" stopColor="#0ea5e9" />
            <stop offset="1" stopColor="#6366f1" />
          </linearGradient>
        </defs>
        <path
          ref={trackRef}
          className="stroke-muted-foreground/40 [stroke-width:2]"
          strokeDasharray="1 10"
        />
        <path
          ref={lineRef}
          className="[stroke-width:3] opacity-0 sm:[stroke-width:4]"
          stroke={`url(#${gradientId})`}
        />
        <circle
          ref={dotRef}
          r={7}
          className="fill-background stroke-primary [stroke-width:3] opacity-0 drop-shadow-[0_0_8px_hsl(var(--primary)/0.7)]"
        />
      </svg>
      {children}
    </div>
  );
}
