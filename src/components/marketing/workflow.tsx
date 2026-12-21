"use client";

import * as React from "react";
import { Check, Plus } from "lucide-react";

const STEPS = [
  {
    n: "01",
    title: "Capture",
    body: "Upload an HTML file or a ZIP, or write the block in the built-in code editor. Every save becomes a version you can preview and restore.",
  },
  {
    n: "02",
    title: "Share",
    body: "Publish a block to the community feed with an open-source license. Others can save it, like it, or fork it into their own library.",
  },
  {
    n: "03",
    title: "Compose",
    body: "Pick one block for each section of a page, edit any element in the live editor, and preview the result at desktop, tablet or phone width.",
  },
  {
    n: "04",
    title: "Ship",
    body: "Export a ZIP with index.html, your assets and a credits file. Put it on any static host; nothing ties it to Blocksmith.",
  },
] as const;

const STEP_MS = 5000;

function StepChips({ index }: { index: number }) {
  if (index === 0) {
    return (
      <>
        <span className="lchip gl">
          <span className="dot" style={{ background: "#E5484D" }} />
          HTML file
        </span>
        <span className="lchip gl">
          <span className="dot" style={{ background: "#F5A623" }} />
          ZIP bundle
        </span>
        <span className="lchip gl" style={{ color: "#1E5B3A" }}>
          <span className="dot" style={{ background: "#2FB369" }} />
          Code editor
        </span>
      </>
    );
  }
  if (index === 1) {
    return (
      <>
        <span className="lchip gl">Save</span>
        <span className="lchip gl">Like</span>
        <span className="lchip gl" style={{ color: "#1C4571", fontWeight: 600 }}>
          Fork
        </span>
      </>
    );
  }
  if (index === 2) {
    return (
      <>
        <span className="lchip gl" style={{ color: "#1C4571", fontWeight: 600 }}>
          Desktop
        </span>
        <span className="lchip gl">Tablet</span>
        <span className="lchip gl">Phone</span>
      </>
    );
  }
  return (
    <>
      {["index.html", "assets/", "CREDITS.md"].map((name) => (
        <span key={name} className="lchip gl mono" style={{ fontSize: 13 }}>
          {name}
        </span>
      ))}
    </>
  );
}

function Tick() {
  return (
    <span style={{ color: "#3DDC97", display: "flex" }}>
      <Check style={{ width: 14, height: 14 }} strokeWidth={2.6} />
    </span>
  );
}

function CommunityRow({
  on,
  name,
  by,
  likes,
  forks,
  thumb,
}: {
  on?: boolean;
  name: string;
  by: string;
  likes: number;
  forks: number;
  thumb: React.ReactNode;
}) {
  return (
    <div className={on ? "vrow on" : "vrow"} style={{ alignItems: "flex-start" }}>
      {thumb}
      <span style={{ flex: 1 }}>
        <b style={{ display: "block", color: on ? "#fff" : undefined }}>{name}</b>
        <span style={{ display: "block", fontSize: 12.5, color: "#A3A8B2" }}>{by}</span>
        <span
          style={{
            display: "flex",
            gap: 14,
            marginTop: 8,
            fontSize: 12.5,
            color: on ? "#C9CDD4" : "#A3A8B2",
          }}
        >
          <span>♥ {likes}</span>
          <span>Forks {forks}</span>
          {on ? (
            <b style={{ marginLeft: "auto", color: "#fff" }}>Save</b>
          ) : (
            <span style={{ marginLeft: "auto" }}>Save</span>
          )}
        </span>
      </span>
    </div>
  );
}

function Panel({ index }: { index: number }) {
  if (index === 0) {
    return (
      <div className="pv" key="capture">
        <div className="hdr">
          <b>Code</b>
          <span style={{ color: "#A3A8B2" }}>Preview</span>
          <span className="r mono" style={{ fontSize: 12 }}>
            hero.html
          </span>
        </div>
        <div className="code">
          <div>
            <span className="n">1</span>
            <span className="t">&lt;section</span> <span className="at">class</span>=
            <span className="st">&quot;hero&quot;</span>
            <span className="t">&gt;</span>
          </div>
          <div>
            <span className="n">2</span>
            {"  "}
            <span className="t">&lt;h1&gt;</span>Coffee, roasted weekly
            <span className="t">&lt;/h1&gt;</span>
          </div>
          <div>
            <span className="n">3</span>
            {"  "}
            <span className="t">&lt;p</span> <span className="at">class</span>=
            <span className="st">&quot;lede&quot;</span>
            <span className="t">&gt;</span>Small-batch…<span className="t">&lt;/p&gt;</span>
          </div>
          <div>
            <span className="n">4</span>
            {"  "}
            <span className="t">&lt;a</span> <span className="at">href</span>=
            <span className="st">&quot;#shop&quot;</span>
            <span className="t">&gt;</span>Shop beans<span className="t">&lt;/a&gt;</span>
            <span
              className="a-blink"
              style={{
                display: "inline-block",
                width: 7,
                height: 14,
                marginLeft: 2,
                verticalAlign: -2,
                background: "#8FB4FF",
              }}
            />
          </div>
          <div>
            <span className="n">5</span>
            <span className="t">&lt;/section&gt;</span>
          </div>
        </div>
        <div style={{ padding: "8px 8px 0", fontSize: 13, color: "#A3A8B2" }}>3 versions</div>
        <div className="vrow on">
          <span className="dot g a-pulse" />
          <b>v3</b>Tighter spacing<small>just now</small>
        </div>
        <div className="vrow">
          <span className="dot" />
          <b>v2</b>New button style<small>2h ago</small>
        </div>
        <div className="vrow">
          <span className="dot" />
          <b>v1</b>First upload<small>Monday</small>
        </div>
        <div
          className="pbtn"
          style={{
            justifyContent: "space-between",
            padding: "0 8px 0 14px",
            background: "rgba(255,255,255,.05)",
            border: "1px solid rgba(255,255,255,.08)",
            color: "#A3A8B2",
            fontWeight: 400,
          }}
        >
          Describe this change
          <span
            style={{
              padding: "7px 12px",
              borderRadius: 9,
              background: "#fff",
              color: "#0D0E11",
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            Save as v4
          </span>
        </div>
      </div>
    );
  }

  if (index === 1) {
    const thumbBase: React.CSSProperties = { flex: "0 0 76px", height: 58, display: "flex" };
    return (
      <div className="pv" key="share">
        <div className="hdr">
          <b>Community</b>
          <span style={{ color: "#A3A8B2" }}>Following</span>
          <span className="r">Most forked</span>
        </div>
        <CommunityRow
          on
          name="Pricing, two tiers"
          by="by @mara, MIT license"
          likes={128}
          forks={24}
          thumb={
            <span className="th" style={{ ...thumbBase, background: "#F3F1EC", gap: 4, padding: 8 }}>
              <i style={{ flex: 1, background: "#D9D3C8", borderRadius: 4 }} />
              <i style={{ flex: 1, background: "#2B2118", borderRadius: 4 }} />
            </span>
          }
        />
        <CommunityRow
          name="Glass navbar"
          by="by @devon, MIT license"
          likes={96}
          forks={31}
          thumb={
            <span
              className="th"
              style={{
                ...thumbBase,
                background: "#1A1C22",
                justifyContent: "space-between",
                padding: 9,
              }}
            >
              <i style={{ width: 18, height: 5, borderRadius: 3, background: "#fff" }} />
              <i
                style={{ width: 22, height: 9, borderRadius: 5, background: "rgba(255,255,255,.35)" }}
              />
            </span>
          }
        />
        <CommunityRow
          name="Centered call to action"
          by="by @ikenna, Apache 2.0"
          likes={74}
          forks={12}
          thumb={
            <span
              className="th"
              style={{
                ...thumbBase,
                background: "#E7ECF5",
                flexDirection: "column",
                justifyContent: "center",
                alignItems: "center",
                gap: 5,
              }}
            >
              <i style={{ width: "70%", height: 5, borderRadius: 3, background: "#1C4571" }} />
              <i style={{ width: "46%", height: 4, borderRadius: 3, background: "#9AAFCC" }} />
            </span>
          }
        />
        <div className="pbtn">Fork into my library</div>
      </div>
    );
  }

  if (index === 2) {
    const dim: React.CSSProperties = { color: "#A3A8B2" };
    return (
      <div className="pv" key="compose">
        <div className="hdr">
          <b>Northwind landing</b>
          <span className="r" style={{ display: "flex", gap: 4 }}>
            <span
              style={{
                padding: "3px 8px",
                borderRadius: 7,
                background: "rgba(255,255,255,.14)",
                color: "#fff",
                fontSize: 12,
              }}
            >
              Desktop
            </span>
            <span style={{ padding: "3px 8px", fontSize: 12 }}>Phone</span>
          </span>
        </div>
        <div className="vrow">
          <Tick />
          Header<small>Glass navbar</small>
        </div>
        <div className="vrow">
          <Tick />
          Hero<small>Split image</small>
        </div>
        <div className="vrow">
          <Tick />
          Features<small>Three up</small>
        </div>
        <div
          className="vrow on"
          style={{ borderStyle: "dashed", borderColor: "rgba(255,255,255,.45)" }}
        >
          <span style={{ display: "flex" }}>
            <Plus style={{ width: 14, height: 14 }} />
          </span>
          <b style={{ color: "#fff" }}>Pricing</b>
          <small style={{ color: "#D3D6DC" }}>Choose a block</small>
        </div>
        <div className="vrow" style={dim}>
          <span style={{ width: 14 }} />
          Story<small>Image left</small>
        </div>
        <div className="vrow" style={dim}>
          <span style={{ width: 14 }} />
          Call to action<small>Banner</small>
        </div>
        <div className="vrow" style={dim}>
          <span style={{ width: 14 }} />
          Footer<small>Simple</small>
        </div>
        <div className="pbtn">Open preview</div>
      </div>
    );
  }

  return (
    <div className="pv" key="ship">
      <div className="hdr">
        <b>Export</b>
        <span className="r" style={{ display: "flex", alignItems: "center", gap: 6, color: "#3DDC97" }}>
          <span className="dot g a-pulse" />
          Ready
        </span>
      </div>
      <div className="vrow on" style={{ display: "block", padding: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: "rgba(61,220,151,.16)",
              color: "#3DDC97",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Check style={{ width: 16, height: 16 }} strokeWidth={2.6} />
          </span>
          <span>
            <b style={{ display: "block", color: "#fff" }}>northwind-landing.zip</b>
            <span style={{ fontSize: 12.5, color: "#A3A8B2" }}>Built just now</span>
          </span>
        </div>
        <div
          style={{
            marginTop: 14,
            height: 5,
            borderRadius: 3,
            background: "rgba(255,255,255,.1)",
            overflow: "hidden",
          }}
        >
          <div
            className="a-prog"
            style={{
              height: 5,
              background: "linear-gradient(90deg,#1FB89A,#3DDC97)",
              animationDuration: "1.4s",
            }}
          />
        </div>
      </div>
      <div className="code" style={{ fontSize: 13, lineHeight: 2 }}>
        <div style={{ color: "#A3A8B2" }}>northwind-landing/</div>
        <div style={{ paddingLeft: 16 }}>index.html</div>
        <div style={{ paddingLeft: 16, color: "#A3A8B2" }}>assets/</div>
        <div style={{ paddingLeft: 32 }}>styles.css</div>
        <div style={{ paddingLeft: 32 }}>roast.jpg</div>
        <div style={{ paddingLeft: 16 }}>CREDITS.md</div>
      </div>
      <p style={{ padding: "4px 8px", fontSize: 13, lineHeight: 1.5, color: "#A3A8B2" }}>
        CREDITS.md lists the author and license of every block you used.
      </p>
      <div className="pbtn">Download ZIP</div>
    </div>
  );
}

/** The four-step "from one section to a whole site" walkthrough. */
export function Workflow() {
  const [active, setActive] = React.useState(0);
  const [auto, setAuto] = React.useState(true);

  React.useEffect(() => {
    if (!auto) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setAuto(false);
      return;
    }
    const id = window.setInterval(() => {
      // Don't advance while the tab is hidden.
      if (!document.hidden) setActive((value) => (value + 1) % STEPS.length);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [auto]);

  return (
    <div className="flow">
      <div className="dpanel" aria-hidden>
        <div className="glo" />
        <Panel index={active} />
      </div>
      <div className={auto ? "steps auto" : "steps"}>
        {STEPS.map((step, index) => (
          <button
            key={step.n}
            type="button"
            className="step"
            aria-pressed={index === active}
            onClick={() => {
              setAuto(false);
              setActive(index);
            }}
          >
            <span className="n">{step.n}</span>
            <span className="t2">{step.title}</span>
            <span className="d">{step.body}</span>
            <span className="chips">
              <StepChips index={index} />
            </span>
            <span className="bar2">
              <i />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Headline whose ink fills in from left to right as it scrolls through view. */
export function FillText({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    function update() {
      frame = 0;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewport = window.innerHeight;
      const progress = (viewport * 0.92 - rect.top) / (viewport * 0.5);
      el.style.setProperty("--p", String(Math.max(0, Math.min(1, progress))));
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <span ref={ref} className="fill">
      {children}
    </span>
  );
}
