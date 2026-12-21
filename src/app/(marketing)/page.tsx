import Link from "next/link";
import { Box, Check, ChevronRight, Layers, Monitor } from "lucide-react";
import { Blob, DotGrid } from "@/components/shared/atmosphere";
import { GithubIcon } from "@/components/shared/github-icon";
import { FillText, Workflow } from "@/components/marketing/workflow";
import "./landing.css";

export const metadata = {
  title: "Build websites from reusable blocks",
};

const REPO = "https://github.com/89Abdullah21/blocksmith";

const STACK = [
  { name: "Next.js", weight: 600 },
  { name: "React", weight: 500 },
  { name: "TypeScript", weight: 700 },
  { name: "Tailwind CSS", weight: 500, italic: true },
  { name: "Supabase", weight: 600 },
  { name: "Vercel", weight: 700 },
  { name: "Monaco", weight: 500 },
  { name: "Postgres", weight: 600 },
];

const SECTIONS = [
  ["Header", "Glass navbar"],
  ["Hero", "Split image"],
  ["Features", "Three up"],
  ["Pricing", "Two tiers"],
  ["Story", "Image left"],
  ["Call to action", "Banner"],
  ["Footer", "Simple"],
] as const;

const CHECKS = [
  "Checked for risky code and leaked API keys",
  "Unsafe file paths in the ZIP skipped",
  "Preview sandboxed, with no cookies and no network",
  "Saved as v1, visible only to you",
];

function Cursor({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 24 24" fill={fill} stroke="#fff" strokeWidth="1.4">
      <path d="M4 3l16 8.5-6.8 1.9L10.2 20z" />
    </svg>
  );
}

function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link className="logo" href={href}>
      <Box className="ic" strokeWidth={1.9} />
      Blocksmith
    </Link>
  );
}

export default function LandingPage() {
  return (
    <div className="lp">
      <div className="lp-head">
        <header className="lp-bar gd">
          <Logo />
          <nav className="lp-nav" aria-label="Main">
            <a href="#workflow">How it works</a>
            <Link href="/explore">Explore</Link>
            <a href={`${REPO}/tree/main/docs`} target="_blank" rel="noreferrer">
              Docs
            </a>
          </nav>
          <div className="lp-cta">
            <Link className="sgn" href="/login">
              Sign in
            </Link>
            <Link className="gs" href="/signup">
              Get started
            </Link>
          </div>
        </header>
      </div>

      <main>
        {/* ---------- hero ---------- */}
        <section className="hero">
          <div className="bg" aria-hidden>
            <DotGrid mask="radial-gradient(ellipse 70% 50% at 50% 26%, #000 20%, transparent 75%)" />
            <Blob
              tone="teal"
              strength={0.42}
              style={{ left: "-16%", top: "34%", width: "62%", height: "70%" }}
            />
            <Blob
              tone="amber"
              strength={0.22}
              style={{
                right: "-14%",
                top: "30%",
                width: "56%",
                height: "64%",
                animationDuration: "26s",
                animationDelay: "-8s",
              }}
            />
            <Blob
              tone="indigo"
              strength={0.24}
              style={{
                left: "26%",
                top: "-12%",
                width: "52%",
                height: "56%",
                animationDuration: "18s",
                animationDelay: "-4s",
              }}
            />
            <Blob
              tone="violet"
              strength={0.22}
              style={{
                right: "8%",
                top: "62%",
                width: "40%",
                height: "40%",
                animationDuration: "22s",
                animationDelay: "-12s",
              }}
            />
          </div>

          <div className="in-wrap">
            <h1>
              <span className="w">Build</span>{" "}
              <span className="w" style={{ animationDelay: ".08s" }}>
                websites
              </span>{" "}
              <span className="w" style={{ animationDelay: ".16s" }}>
                from
              </span>
              <br />
              <span className="w sel-box" style={{ animationDelay: ".28s" }}>
                reusable
                <i aria-hidden />
                <i aria-hidden />
                <i aria-hidden />
                <i aria-hidden />
                <span className="cur you" aria-hidden>
                  <Cursor fill="#5B7CFF" />
                  <b>You</b>
                </span>
              </span>
              <span className="w" style={{ position: "relative", animationDelay: ".4s" }}>
                bl<span className="sr">o</span>
                <svg className="ast" viewBox="0 0 24 24" aria-hidden>
                  <path d="M12 2.2v19.6M2.2 12h19.6M5.1 5.1l13.8 13.8M18.9 5.1 5.1 18.9" />
                </svg>
                cks
                <span className="cur mara" aria-hidden>
                  <Cursor fill="#1FB89A" />
                  <b>Mara</b>
                </span>
              </span>
            </h1>
            <p className="sub">
              Keep every section you build in one library, borrow the community’s best, and ship
              full landing pages as clean HTML.
            </p>
            <div className="ctas">
              <Link className="btn btn-w" href="/signup">
                <span
                  className="shine"
                  style={{
                    background:
                      "linear-gradient(90deg,rgba(91,124,255,0),rgba(91,124,255,.28),rgba(91,124,255,0))",
                  }}
                />
                <span>Get started</span>
                <ChevronRight className="ic" />
              </Link>
              <Link className="btn gd" href="/explore" style={{ color: "#fff", fontWeight: 500 }}>
                Browse blocks
              </Link>
            </div>
          </div>

          <div className="mock" aria-hidden>
            <div className="halo" />
            <div className="floaters">
              <div className="fc" style={{ transform: "rotate(-4deg)" }}>
                <span
                  className="th"
                  style={{ background: "#F3F1EC", display: "flex", gap: 3, padding: "9px 7px" }}
                >
                  <i style={{ flex: 1, background: "#D9D3C8", borderRadius: 2 }} />
                  <i style={{ flex: 1, background: "#2B2118", borderRadius: 2 }} />
                </span>
                <span>
                  <b>Pricing, two tiers</b>
                  <small>From your library</small>
                </span>
              </div>
              <div
                className="fc"
                style={{
                  transform: "translate(30px,-6px) rotate(2.5deg)",
                  animationDelay: "-2s",
                  animationDuration: "7s",
                }}
              >
                <span
                  className="th"
                  style={{
                    background: "#1A1C22",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0 6px",
                  }}
                >
                  <i style={{ height: 4, width: 12, background: "#fff", borderRadius: 2 }} />
                  <i
                    style={{
                      height: 8,
                      width: 16,
                      background: "rgba(255,255,255,.35)",
                      borderRadius: 4,
                    }}
                  />
                </span>
                <span>
                  <b>Glass navbar</b>
                  <small>Forked from the community</small>
                </span>
              </div>
              <div
                className="fc"
                style={{
                  transform: "translate(8px,-12px) rotate(-1.5deg)",
                  animationDelay: "-4s",
                  animationDuration: "5.5s",
                }}
              >
                <span
                  className="th"
                  style={{
                    background: "#E9DCC9",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "0 6px",
                  }}
                >
                  <i style={{ flex: 1, height: 4, background: "#2B2118", borderRadius: 2 }} />
                  <i style={{ width: 14, height: 22, background: "#2B2118", borderRadius: 3 }} />
                </span>
                <span>
                  <b>Hero, split image</b>
                  <small>Drag onto the page</small>
                </span>
              </div>
            </div>

            <div className="frame gd">
              <div className="bar">
                <div className="dots3">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="url">
                  <span className="dot g a-pulse" />
                  blocksmith.app/sites/northwind
                </div>
                <div className="pills">
                  <span
                    className="pill"
                    style={{ border: "1px solid rgba(255,255,255,.16)", color: "#D3D6DC" }}
                  >
                    Preview
                  </span>
                  <span
                    className="pill"
                    style={{ background: "#fff", color: "#0D0E11", fontWeight: 600 }}
                  >
                    Export
                  </span>
                </div>
              </div>
              <div className="body">
                <div className="canvas">
                  <div className="nw-nav">
                    <b>Northwind</b>
                    <span>Shop</span>
                    <span>Subscriptions</span>
                    <span>About</span>
                    <span className="cart">Cart</span>
                  </div>
                  <div className="selbox">
                    <span className="tag">Hero, split image</span>
                    <i className="h" style={{ left: -5, top: -5 }} />
                    <i className="h" style={{ right: -5, top: -5 }} />
                    <i className="h" style={{ left: -5, bottom: -5 }} />
                    <i className="h" style={{ right: -5, bottom: -5 }} />
                    <div style={{ flex: "1 1 260px" }}>
                      <div className="nw-h">
                        Coffee roasted the week you order it
                        <span className="caret" />
                      </div>
                      <p className="nw-p">
                        Small-batch beans from three farms, shipped within two days of roasting.
                      </p>
                      <div className="nw-b">
                        <span>Shop beans</span>
                        <span>How we roast</span>
                      </div>
                    </div>
                    <div className="bag">
                      <i />
                    </div>
                  </div>
                  <div className="skel">
                    <div />
                    <div />
                    <div />
                  </div>
                  <div className="devpill gd">
                    <span>
                      <Monitor className="ic" />
                      Desktop
                    </span>
                    <span>Tablet</span>
                    <span>Phone</span>
                  </div>
                </div>
                <div className="side-p gd">
                  <div className="hdr">
                    <b>
                      <Layers className="ic" />
                      Sections
                    </b>
                    <span style={{ color: "#A3A8B2" }}>Theme</span>
                    <span style={{ marginLeft: "auto", color: "#A3A8B2", fontSize: 13 }}>
                      7 sections
                    </span>
                  </div>
                  {SECTIONS.map(([name, variant]) =>
                    name === "Hero" ? (
                      <div className="srow on" key={name}>
                        <span className="shine" style={{ width: "30%", animationDuration: "4.5s" }} />
                        {name}
                        <small>{variant}</small>
                      </div>
                    ) : (
                      <div className="srow" key={name}>
                        {name}
                        <small>{variant}</small>
                      </div>
                    ),
                  )}
                  <div className="wbtn">Export site</div>
                </div>
              </div>
            </div>
          </div>

          <div className="stack-strip">
            <p>Built on an open stack you already know</p>
            <div className="marq">
              <div>
                {[0, 1].map((copy) =>
                  STACK.map((item) => (
                    <span
                      key={`${copy}-${item.name}`}
                      aria-hidden={copy === 1 || undefined}
                      style={{
                        fontWeight: item.weight,
                        fontStyle: item.italic ? "italic" : undefined,
                      }}
                    >
                      {item.name}
                    </span>
                  )),
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ---------- statement ---------- */}
        <section className="lsec stmt">
          <p>
            <span className="g">Stop rebuilding the same hero section for every project.</span>{" "}
            <FillText>Build it once and reuse it on every site you ship.</FillText>
          </p>
          <a className="gh" href={REPO} target="_blank" rel="noreferrer">
            <GithubIcon className="ic" />
            Free and open source on GitHub
          </a>
        </section>

        {/* ---------- workflow ---------- */}
        <section className="lsec" id="workflow" style={{ padding: "0 24px 136px" }}>
          <div className="bg" aria-hidden>
            <Blob
              tone="teal"
              strength={0.34}
              style={{ left: "-6%", top: "22%", width: "52%", height: "66%" }}
            />
            <Blob
              tone="blue"
              strength={0.32}
              style={{
                right: "-8%",
                top: "24%",
                width: "54%",
                height: "72%",
                animationDuration: "24s",
                animationDelay: "-10s",
              }}
            />
            <Blob
              tone="orange"
              strength={0.28}
              style={{
                left: "30%",
                bottom: "-10%",
                width: "44%",
                height: "50%",
                animationDuration: "19s",
                animationDelay: "-6s",
              }}
            />
          </div>
          <div className="win gl">
            <div className="tl" aria-hidden>
              <i style={{ background: "#FF5F57" }} />
              <i style={{ background: "#FEBC2E" }} />
              <i style={{ background: "#28C840" }} />
            </div>
            <div className="inner">
              <h2 className="ttl ctr" style={{ maxWidth: 780, margin: "0 auto" }}>
                From one section to a whole site
              </h2>
              <p className="lede ctr">
                Save what you build, borrow what’s good, put it together and ship it. Pick a step to
                see it.
              </p>
              <Workflow />
            </div>
          </div>
        </section>

        {/* ---------- security ---------- */}
        <section className="dsec">
          <div className="bg" aria-hidden>
            <DotGrid mask="radial-gradient(ellipse 60% 60% at 50% 60%, #000 10%, transparent 70%)" />
            <Blob
              tone="violet"
              strength={0.34}
              style={{ left: "22%", top: "30%", width: "60%", height: "70%" }}
            />
            <Blob
              tone="teal"
              strength={0.26}
              style={{
                left: "4%",
                top: "52%",
                width: "46%",
                height: "56%",
                animationDuration: "23s",
                animationDelay: "-9s",
              }}
            />
          </div>
          <div style={{ position: "relative", maxWidth: 1160, margin: "0 auto", textAlign: "center" }}>
            <h2 className="ttl" style={{ maxWidth: 820, margin: "0 auto" }}>
              Previews that can’t reach your app
            </h2>
            <p className="lede" style={{ color: "#A6ABB5", maxWidth: 600 }}>
              Every block is checked when you upload it and runs in a locked-down frame. Your
              library stays private until you choose to publish.
            </p>
            <div className="term gd">
              <div className="th2">
                <Box className="ic" style={{ width: 15, height: 15, color: "#E8836B" }} />
                Upload
                <span className="mono" style={{ marginLeft: "auto", color: "#A3A8B2", fontSize: 12.5 }}>
                  ~/library
                </span>
              </div>
              <div className="tb">
                <div className="beam" aria-hidden />
                <div style={{ position: "relative" }}>
                  <span style={{ color: "#A3A8B2" }}>&gt;</span> upload pricing-two-tiers.zip
                </div>
                <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="dot g a-pulse" />
                  scan <span style={{ color: "#A3A8B2" }}>· 6 files, 2 assets</span>
                </div>
                <div className="checks">
                  {CHECKS.map((label) => (
                    <div key={label}>
                      <span className="ck">
                        <Check className="ic" strokeWidth={3} />
                      </span>
                      {label}
                    </div>
                  ))}
                </div>
                <div style={{ position: "relative", color: "#8A8F99" }}>
                  · ready to preview
                  <span
                    className="a-blink"
                    style={{
                      display: "inline-block",
                      width: 7,
                      height: 14,
                      marginLeft: 4,
                      verticalAlign: -2,
                      background: "#8A8F99",
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- bento, closing call to action, footer ---------- */}
        <section className="lsec" style={{ padding: "136px 24px 0" }}>
          <div className="bg" aria-hidden>
            <Blob
              tone="blue"
              strength={0.3}
              style={{ left: "-10%", top: "12%", width: "56%", height: "50%" }}
            />
            <Blob
              tone="teal"
              strength={0.3}
              style={{ right: "-10%", top: "6%", width: "50%", height: "44%", animationDelay: "-7s" }}
            />
            <Blob
              tone="orange"
              strength={0.26}
              style={{
                right: "20%",
                bottom: "-6%",
                width: "44%",
                height: "40%",
                animationDuration: "18s",
                animationDelay: "-3s",
              }}
            />
          </div>

          <div style={{ position: "relative", maxWidth: 1160, margin: "0 auto" }}>
            <h2 className="ttl" style={{ marginBottom: 48, maxWidth: 640 }}>
              Designed for how you already build
            </h2>
            <div className="bento">
              <div className="bc gl lift" style={{ flex: "1 1 560px" }}>
                <div
                  className="art"
                  style={{ flex: 1, minHeight: 400, gap: 18, flexWrap: "wrap" }}
                  aria-hidden
                >
                  <div
                    style={{
                      width: 300,
                      maxWidth: "100%",
                      borderRadius: 16,
                      background: "#fff",
                      border: "1px solid #E8E8E4",
                      boxShadow: "0 24px 50px -26px rgba(16,18,24,.35)",
                      padding: 22,
                    }}
                  >
                    <div style={{ height: 7, width: "34%", borderRadius: 4, background: "#D8D8D3" }} />
                    <div
                      style={{
                        marginTop: 16,
                        fontSize: 22,
                        fontWeight: 600,
                        letterSpacing: "-.03em",
                        lineHeight: 1.1,
                      }}
                    >
                      Coffee roasted the week you order it
                    </div>
                    <div
                      style={{
                        height: 6,
                        width: "86%",
                        borderRadius: 4,
                        background: "#E6E6E1",
                        marginTop: 14,
                      }}
                    />
                    <div
                      style={{
                        height: 6,
                        width: "62%",
                        borderRadius: 4,
                        background: "#E6E6E1",
                        marginTop: 7,
                      }}
                    />
                    <div
                      style={{
                        position: "relative",
                        display: "inline-block",
                        marginTop: 20,
                        padding: "10px 18px",
                        borderRadius: 999,
                        backgroundColor: "#1C4571",
                        color: "#fff",
                        fontSize: 13,
                        fontWeight: 600,
                        outline: "1.5px solid #5B7CFF",
                        outlineOffset: 4,
                        animation: "bs-hue 10s infinite, bs-rad 5s ease-in-out infinite",
                      }}
                    >
                      Shop beans
                    </div>
                  </div>
                  <div
                    className="a-float"
                    style={{
                      width: 210,
                      borderRadius: 16,
                      padding: 16,
                      fontSize: 13,
                      color: "#4F535B",
                      background: "rgba(255,255,255,.92)",
                      border: "1px solid #fff",
                      boxShadow: "0 24px 48px -24px rgba(16,18,24,.35)",
                      animationDuration: "7s",
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 600, color: "#0D0E11" }}>Button</div>
                    <div style={{ marginTop: 14 }}>Fill</div>
                    <div style={{ position: "relative", display: "flex", gap: 8, marginTop: 8 }}>
                      <span
                        style={{
                          position: "absolute",
                          left: 0,
                          top: 0,
                          width: 22,
                          height: 22,
                          borderRadius: "50%",
                          boxShadow: "0 0 0 2px #fff,0 0 0 4px #5B7CFF",
                          animation: "bs-ring 10s infinite",
                        }}
                      />
                      {["#1C4571", "#2B2118", "#1F8A6E", "#D86A3C"].map((color) => (
                        <span
                          key={color}
                          style={{ width: 22, height: 22, borderRadius: "50%", background: color }}
                        />
                      ))}
                    </div>
                    <div style={{ marginTop: 16 }}>Corner radius</div>
                    <div
                      style={{
                        marginTop: 10,
                        height: 4,
                        borderRadius: 2,
                        background: "linear-gradient(90deg,#1C4571,#5B7CFF)",
                        position: "relative",
                      }}
                    >
                      <div
                        style={{
                          position: "absolute",
                          left: "85%",
                          top: -6,
                          width: 16,
                          height: 16,
                          marginLeft: -8,
                          borderRadius: "50%",
                          background: "#fff",
                          border: "1px solid #CFCFCA",
                          boxShadow: "0 2px 8px rgba(0,0,0,.18)",
                          animation: "bs-thumbx 5s ease-in-out infinite",
                        }}
                      />
                    </div>
                    <div style={{ marginTop: 16, display: "flex" }}>
                      <span>Padding</span>
                      <span style={{ marginLeft: "auto", color: "#0D0E11" }}>10 × 18</span>
                    </div>
                  </div>
                </div>
                <div className="tx">
                  <h3>Edit any element on the page</h3>
                  <p style={{ maxWidth: 460 }}>
                    Click a heading, link, image or button in the live preview and change its text,
                    colors and spacing without opening the code.
                  </p>
                </div>
              </div>

              <div style={{ flex: "1 1 380px", display: "flex", flexDirection: "column", gap: 16 }}>
                <div className="bc gl lift">
                  <div
                    className="art"
                    style={{ height: 190, flexDirection: "column", gap: 8, padding: "0 24px" }}
                    aria-hidden
                  >
                    <div
                      style={{
                        width: "100%",
                        maxWidth: 300,
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "11px 14px",
                        borderRadius: 12,
                        background: "#fff",
                        border: "1px solid #E3E3DF",
                        boxShadow: "0 14px 30px -20px rgba(16,18,24,.35)",
                        fontSize: 13,
                        animation: "bs-newver 6s ease-out infinite",
                      }}
                    >
                      <span className="dot g a-pulse" />
                      <b>v4</b>Rounded buttons
                      <span style={{ marginLeft: "auto", color: "#4F535B", fontSize: 12 }}>now</span>
                    </div>
                    <div
                      style={{
                        width: "92%",
                        maxWidth: 280,
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "10px 14px",
                        borderRadius: 12,
                        background: "rgba(255,255,255,.75)",
                        border: "1px solid #E6E6E2",
                        fontSize: 13,
                        color: "#4F535B",
                      }}
                    >
                      <b style={{ color: "#2A2C31" }}>v3</b>Tighter spacing
                      <span
                        style={{ marginLeft: "auto", color: "#1C4571", fontWeight: 600, fontSize: 12 }}
                      >
                        Restore
                      </span>
                    </div>
                    <div
                      style={{
                        width: "84%",
                        maxWidth: 260,
                        display: "flex",
                        gap: 10,
                        padding: "9px 14px",
                        borderRadius: 12,
                        background: "rgba(255,255,255,.55)",
                        border: "1px solid #E9E9E5",
                        fontSize: 12.5,
                        color: "#5D616A",
                      }}
                    >
                      <b>v2</b>New button style
                    </div>
                  </div>
                  <div className="tx">
                    <h3>Every save is a version</h3>
                    <p>Read the changelog, preview an older version and restore it in one click.</p>
                  </div>
                </div>

                <div className="bc gl lift">
                  <div className="art" style={{ height: 190, padding: "0 24px" }} aria-hidden>
                    <div
                      className="mono"
                      style={{
                        width: "100%",
                        maxWidth: 320,
                        borderRadius: 12,
                        background: "#fff",
                        border: "1px solid #E3E3DF",
                        boxShadow: "0 14px 30px -20px rgba(16,18,24,.35)",
                        overflow: "hidden",
                        fontSize: 12,
                      }}
                    >
                      <div
                        style={{
                          padding: "8px 12px",
                          borderBottom: "1px solid #EFEFEB",
                          color: "#2A2C31",
                          fontWeight: 500,
                        }}
                      >
                        index.html
                      </div>
                      <div style={{ padding: "6px 0", lineHeight: 1.9, color: "#5D616A" }}>
                        <div style={{ padding: "0 12px" }}>
                          <span style={{ color: "#767A82", marginRight: 10 }}>3</span>&lt;head&gt;
                        </div>
                        <div
                          style={{
                            padding: "0 12px",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            backgroundColor: "#E8F6EE",
                            color: "#1E5B3A",
                            animation: "bs-glow 2.4s ease-in-out infinite",
                          }}
                        >
                          <span style={{ color: "#2E7D52", marginRight: 10 }}>4</span>+ &lt;link
                          href=&quot;assets/styles.css&quot;&gt;
                        </div>
                        <div style={{ padding: "0 12px" }}>
                          <span style={{ color: "#767A82", marginRight: 10 }}>5</span>&lt;/head&gt;
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="tx">
                    <h3>A ZIP that runs anywhere</h3>
                    <p>index.html, assets and credits, ready for any static host.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div style={{ position: "relative", maxWidth: 1160, margin: "0 auto", padding: "176px 0 96px" }}>
            <div className="cta-ring">
              <div className="cta-in">
                <div className="bg" style={{ borderRadius: 28.5 }} aria-hidden>
                  <Blob
                    tone="teal"
                    strength={0.28}
                    style={{ left: "-10%", bottom: "-40%", width: "60%", height: "120%" }}
                  />
                  <Blob
                    tone="indigo"
                    strength={0.22}
                    style={{
                      left: "30%",
                      top: "-50%",
                      width: "50%",
                      height: "110%",
                      animationDelay: "-9s",
                    }}
                  />
                </div>
                <div style={{ position: "relative", zIndex: 2, maxWidth: 520 }}>
                  <h2 className="ttl" style={{ fontSize: "clamp(34px,4.4vw,58px)" }}>
                    Your next website is a few blocks away
                  </h2>
                  <div
                    style={{
                      marginTop: 32,
                      display: "flex",
                      alignItems: "center",
                      gap: 18,
                      flexWrap: "wrap",
                    }}
                  >
                    <Link
                      className="btn btn-n"
                      href="/signup"
                      style={{ minHeight: 50, padding: "0 22px" }}
                    >
                      <span className="shine" />
                      <span>Get started</span>
                      <ChevronRight className="ic" />
                    </Link>
                    <span style={{ fontSize: 15, color: "#A6ABB5" }}>Free and open source</span>
                  </div>
                </div>
                <div className="cta-panel" aria-hidden>
                  <div style={{ display: "flex", gap: 16, padding: "4px 6px 6px", fontSize: 14 }}>
                    <b style={{ color: "#fff" }}>Sections</b>
                    <span style={{ color: "#A3A8B2" }}>Theme</span>
                    <span style={{ marginLeft: "auto", color: "#A3A8B2", fontSize: 13 }}>
                      Northwind
                    </span>
                  </div>
                  <div
                    style={{
                      flex: "0 0 150px",
                      borderRadius: 14,
                      background: "#FBFAF7",
                      padding: 18,
                      display: "flex",
                      gap: 12,
                      alignItems: "center",
                      color: "#2B2118",
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 600,
                          letterSpacing: "-.03em",
                          lineHeight: 1.1,
                        }}
                      >
                        Coffee roasted the week you order it
                      </div>
                      <div
                        style={{
                          marginTop: 10,
                          display: "inline-block",
                          padding: "5px 10px",
                          borderRadius: 999,
                          background: "#2B2118",
                          color: "#FBFAF7",
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      >
                        Shop beans
                      </div>
                    </div>
                    <div
                      style={{
                        flex: "0 0 74px",
                        height: 100,
                        borderRadius: 10,
                        background: "linear-gradient(160deg,#EADBC6,#C9A27E)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <div style={{ width: 38, height: 62, borderRadius: 6, background: "#2B2118" }} />
                    </div>
                  </div>
                  {SECTIONS.filter(([name]) => name !== "Story" && name !== "Call to action").map(
                    ([name, variant]) => (
                      <div className={name === "Hero" ? "srow on" : "srow"} key={name}>
                        {name}
                        <small>{variant}</small>
                      </div>
                    ),
                  )}
                </div>
              </div>
            </div>
          </div>

          <footer className="foot">
            <div className="in2">
              <Logo />
              <nav aria-label="Footer">
                <Link href="/explore">Explore</Link>
                <a href={`${REPO}/tree/main/docs`} target="_blank" rel="noreferrer">
                  Docs
                </a>
                <a href={`${REPO}/blob/main/docs/CONTRIBUTING.md`} target="_blank" rel="noreferrer">
                  Contributing
                </a>
                <a href={`${REPO}/blob/main/docs/SECURITY.md`} target="_blank" rel="noreferrer">
                  Security
                </a>
              </nav>
              <div className="end">
                <a
                  href={REPO}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Blocksmith on GitHub"
                  style={{ display: "flex" }}
                >
                  <GithubIcon className="ic" />
                </a>
                <span>© {new Date().getFullYear()} Blocksmith. Free and open source.</span>
              </div>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
