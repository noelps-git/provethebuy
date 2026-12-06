// Builds provethebuy.com into apps/site/dist: landing, pricing, security, docs (from /docs/*.md),
// the playground, and the files that help developers and search engines find it.
// Run from the repo root: npm run build:site
import { readFile, writeFile, mkdir, rm, cp, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";

const SITE = "https://provethebuy.com";
const APP = "https://app.provethebuy.com";
const REPO = "https://github.com/noelps-git/provethebuy";
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const OUT = join(HERE, "dist");
const TODAY = new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------- docs manifest
// Titles and descriptions are written for search: say what a developer would type.
const DOCS = [
  { group: "Get started", slug: "quickstart", file: "quickstart.md", nav: "Quickstart", title: "Quickstart: verify AI-agent orders in Node.js", description: "Install @provethebuy/verify, verify an agent's signed request at checkout in shadow mode, and read the decision. Express middleware included." },
  { group: "Get started", slug: "cli", file: "cli.md", nav: "CLI and traffic-check", title: "traffic-check CLI: count AI-agent traffic in your access logs", description: "Run npx @provethebuy/cli traffic-check on an nginx or Apache log to see how many ChatGPT, Claude and Perplexity agents hit your store and checkout." },
  { group: "Concepts", slug: "protocols", file: "protocols.md", nav: "Protocols", title: "Verifying Visa TAP, Mastercard Agent Pay, AP2 and RFC 9421 signatures", description: "Exactly what ProveTheBuy checks for each agent-commerce standard: RFC 9421, Web Bot Auth, Visa Trusted Agent Protocol, Verifiable Intent, AP2 and Stripe shared payment tokens." },
  { group: "Concepts", slug: "policy", file: "policy.md", nav: "Policy", title: "Policy: allow, step up or block agent orders", description: "Every option in the ProveTheBuy YAML policy: shadow and enforce modes, fail open, mandate handling, limits and agent reputation." },
  { group: "Concepts", slug: "architecture", file: "architecture.md", nav: "Architecture", title: "Architecture: how agent orders are verified and evidence is kept", description: "The parts of ProveTheBuy, how data moves between them, and what a hash-chained evidence record holds." },
  { group: "Concepts", slug: "flows", file: "flows.md", nav: "Flows", title: "Flows: setup, order time and dispute time", description: "Diagrams of how ProveTheBuy is set up, what happens when an agent places an order, and how a chargeback is answered months later." },
  { group: "Concepts", slug: "security", file: "security.md", nav: "Threat model", title: "Threat model for agent-order verification", description: "The threats ProveTheBuy protects against, including replays, edited requests, key rotation and over-limit orders, and how each is handled." },
  { group: "Project", slug: "roadmap", file: "roadmap.md", nav: "Roadmap", title: "Roadmap", description: "What ships next in ProveTheBuy: Python and Go verifiers, a Stripe App, and full AP2 support." },
];

// ---------------------------------------------------------------- icons (Lucide, ISC)
const ICONS = {
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
  scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  "file-check": '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M9 15l2 2 4-4"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  terminal: '<path d="m4 17 6-6-6-6M12 19h8"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] ?? ""}</svg>`;

const MARK = () => `<svg class="logo-mark" width="28" height="28" viewBox="0 0 36 36" aria-hidden="true"><defs><mask id="sq1mask"><rect width="36" height="36" fill="white"/><rect x="14" y="14" width="8" height="8" rx="4" fill="black"/></mask><mask id="sq2mask"><rect width="36" height="36" fill="white"/><rect x="14" y="14" width="8" height="8" rx="4" fill="black"/></mask></defs><rect x="0" y="0" width="22" height="22" rx="6" fill="url(#logoSquare1)" mask="url(#sq1mask)"/><rect x="14" y="14" width="22" height="22" rx="6" fill="url(#logoSquare2)" mask="url(#sq2mask)"/></svg>`;

// Engraved-line background, the "certificate" motif. Used on dark headers only.
function guilloche(h) {
  const lines = [];
  for (let k = 0; k < 16; k++) {
    let d = "";
    const amp = h * 0.11 + k * (h / 120);
    for (let x = 0; x <= 1440; x += 12) {
      const y = h / 2 + Math.sin(x / 90 + k * 0.38) * amp * Math.cos(x / 520 + k * 0.17);
      d += (x ? "L" : "M") + x + " " + y.toFixed(1);
    }
    lines.push(`<path d="${d}"/>`);
  }
  return `<svg class="guilloche" viewBox="0 0 1440 ${h}" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="#222A58" stroke-width="0.8">${lines.join("")}</svg>`;
}

const fill = (html) => html
  .replace(/\{\{icon:([a-z-]+)\}\}/g, (_, n) => icon(n))
  .replace(/\{\{guilloche:(\d+)\}\}/g, (_, h) => guilloche(Number(h)));

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---------------------------------------------------------------- layout
// Global SVG gradient defs used by icons, logo, and cloud flow line
const SVG_DEFS = `<svg class="svg-defs" aria-hidden="true"><defs>
<linearGradient id="iconGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#6366F1"/><stop offset="100%" stop-color="#22D3EE"/></linearGradient>
<linearGradient id="logoSquare1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#7C6CF0"/><stop offset="100%" stop-color="#5B8DEF"/></linearGradient>
<linearGradient id="logoSquare2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#4DA0F0"/><stop offset="100%" stop-color="#22D3EE"/></linearGradient>
</defs></svg>`;

function layout({ path, title, description, body, jsonld = [], current = "", extraHead = "", type = "website" }) {
  const url = SITE + path;
  const fullTitle = path === "/" ? title : `${title} | ProveTheBuy`;
  const navLink = (href, label, key) => `<a href="${href}"${current === key ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#09090B">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="ProveTheBuy">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(fullTitle)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE}/og.png">
<link rel="alternate" type="text/plain" title="LLM-readable summary" href="/llms.txt">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700;800&family=Geist+Mono:wght@400;500;600&family=Newsreader:opsz,wght@6..72,500;6..72,600&display=swap">
<link rel="stylesheet" href="/site.css">
${jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join("\n")}
${extraHead}
<script>
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug getPageviewId".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
  posthog.init('phc_p4iY4YqQyfYKwC29v3tjzxjbA5bV7L8j76SrebYkB66P',{api_host:'https://us.i.posthog.com',person_profiles:'identified_only'});
</script>
</head>
<body>
${SVG_DEFS}
<div class="gradient-mesh"></div>
<div class="noise"></div>
<div class="scroll-progress" id="scrollProgress"></div>
<a class="skip" href="#main">Skip to content</a>
<header class="top" id="topNav">
  <div class="wrap">
    <a class="logo" href="/">${MARK()}ProveTheBuy</a>
    <button class="menu-btn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="site-nav">${icon("menu")}</button>
    <nav id="site-nav" aria-label="Main">
      ${navLink("/docs/quickstart", "Docs", "docs")}
      ${navLink("/agent-identity", "Agent Identity", "agent-identity")}
      ${navLink("/agent-threat-check", "Threat Check", "agent-threat-check")}
      ${navLink("/triangulation", "Anti-fraud", "triangulation")}
      ${navLink("/playground", "Playground", "playground")}
      ${navLink("/pricing", "Pricing", "pricing")}
      <a class="gh" href="${REPO}">${icon("github")}Star</a>
      <a class="btn btn-line btn-sm nav-cta" href="${APP}/login">Get started</a>
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site">
  <div class="wrap">
    <div class="brand-col">
      <a class="logo" href="/">${MARK()}ProveTheBuy</a>
      <p>Open-source agent-order verification. Apache-2.0 licensed.</p>
    </div>
    <div><h4>Product</h4><ul>
      <li><a href="/agent-identity">Agent Identity</a></li>
      <li><a href="/agent-threat-check">Threat Check</a></li>
      <li><a href="/triangulation">Anti-fraud</a></li>
      <li><a href="/pricing">Pricing</a></li>
      <li><a href="/playground">Playground</a></li>
    </ul></div>
    <div><h4>Developers</h4><ul>
      <li><a href="/docs/quickstart">Quickstart</a></li>
      <li><a href="/docs/cli">CLI</a></li>
      <li><a href="/docs/protocols">Protocols</a></li>
      <li><a href="/security">Security</a></li>
    </ul></div>
    <div><h4>Open source</h4><ul>
      <li><a href="${REPO}">GitHub</a></li>
      <li><a href="https://www.npmjs.com/package/@provethebuy/verify">npm</a></li>
      <li><a href="${REPO}/tree/main/test-vectors">Test vectors</a></li>
      <li><a href="/llms.txt">llms.txt</a></li>
    </ul></div>
    <div class="fine"><span>&copy; ${new Date().getFullYear()} ProveTheBuy</span><span>Apache-2.0</span></div>
  </div>
</footer>
<script src="/site.js" defer></script>
</body>
</html>
`;
}

// ---------------------------------------------------------------- docs rendering
const slugOf = (file) => DOCS.find((d) => d.file === file)?.slug;
const idOf = (text) => text.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9 -]/g, "").trim().replace(/\s+/g, "-");

function rewriteHref(href) {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const [p, hash] = href.split("#");
  const tail = hash ? "#" + hash : "";
  const base = p.replace(/^\.\//, "");
  if (base === "README.md" || base === "") return "/docs" + tail;
  const slug = slugOf(base);
  if (slug) return `/docs/${slug}${tail}`;
  if (base.startsWith("images/")) return `/docs/${base}`;
  if (base.endsWith(".md") && !base.includes("/")) return `${REPO}/blob/main/docs/${base}${tail}`;
  return `${REPO}/tree/main/${base.replace(/^(\.\.\/)+/, "")}${tail}`;
}

function markdown() {
  const m = new Marked({ gfm: true });
  m.use({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        return `<h${depth} id="${idOf(html)}">${html}</h${depth}>\n`;
      },
      code({ text, lang }) {
        if (lang === "mermaid") return `<pre class="mermaid">${esc(text)}</pre>\n`;
        return `<pre><code${lang ? ` class="language-${esc(lang)}"` : ""}>${esc(text)}</code></pre>\n`;
      },
      link({ href, title, tokens }) {
        const inner = this.parser.parseInline(tokens);
        return `<a href="${esc(rewriteHref(href))}"${title ? ` title="${esc(title)}"` : ""}>${inner}</a>`;
      },
      image({ href, text }) {
        return `<img src="${esc(rewriteHref(href))}" alt="${esc(text)}" loading="lazy">`;
      },
    },
  });
  return m;
}

function docsNav(currentSlug) {
  let html = "", group = "";
  for (const d of DOCS) {
    if (d.group !== group) { group = d.group; html += `<h4>${esc(group)}</h4>`; }
    html += `<a href="/docs/${d.slug}"${d.slug === currentSlug ? ' aria-current="page"' : ""}>${esc(d.nav)}</a>`;
  }
  return `<nav class="docs-nav" aria-label="Docs">${html}</nav>`;
}

const MERMAID = `<script type="module">import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs";mermaid.initialize({ startOnLoad: true, theme: "base", themeVariables: { fontFamily: "Geist, system-ui, sans-serif", primaryColor: "#18181B", primaryBorderColor: "#6366F1", primaryTextColor: "#E4E4E7", lineColor: "#71717A", secondaryColor: "#111113", tertiaryColor: "#09090B", background: "#09090B" } });</script>`;

// ---------------------------------------------------------------- build
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const write = async (rel, content) => { const f = join(OUT, rel); await mkdir(dirname(f), { recursive: true }); await writeFile(f, content); };

// Static assets
await cp(join(HERE, "static"), OUT, { recursive: true });

// Playground (the same app as `npm run demo`, served with the /api function)
const PG = join(ROOT, "apps", "playground", "public");
for (const f of ["app.html", "app.js", "app.css", "theme.css"]) await cp(join(PG, f), join(OUT, f));
for (const f of ["lab.js", "lab.css"]) await cp(join(PG, f), join(OUT, f));
// The playground lab page: one source (apps/playground/public/lab.html), wrapped in the site layout.
const labSrc = await readFile(join(PG, "lab.html"), "utf8");
const labBody = labSrc.slice(labSrc.indexOf("<!--lab:start-->") + 16, labSrc.indexOf("<!--lab:end-->"));
const writePlayground = () => write("playground.html", layout({
  path: "/playground", current: "playground",
  title: "Playground: send an agent shopping, then try to break it",
  description: "Pick a store, send an AI agent to buy something, see exactly what the merchant gets, try to break it, then jump 40 days ahead to the chargeback. Runs the real open-source verifier.",
  body: labBody, extraHead: '<link rel="stylesheet" href="/lab.css">',
}));

const ORG = { "@type": "Organization", name: "ProveTheBuy", url: SITE, logo: `${SITE}/favicon.svg`, sameAs: [REPO, "https://www.npmjs.com/package/@provethebuy/verify"] };
const CODE = {
  "@context": "https://schema.org", "@type": "SoftwareSourceCode", name: "ProveTheBuy",
  description: "Open-source verifier for AI-agent orders: Visa Trusted Agent Protocol, Mastercard Agent Pay and Verifiable Intent, AP2, RFC 9421 HTTP message signatures, with tamper-evident dispute evidence.",
  url: SITE, codeRepository: REPO, programmingLanguage: ["TypeScript", "JavaScript"], runtimePlatform: "Node.js 18.17+", license: "https://www.apache.org/licenses/LICENSE-2.0", author: ORG,
};
const APPLD = {
  "@context": "https://schema.org", "@type": "SoftwareApplication", name: "ProveTheBuy Cloud", applicationCategory: "BusinessApplication", operatingSystem: "Web",
  url: APP, offers: [["Free", "0"], ["Indie", "9"], ["Pro", "49"], ["Scale", "199"]].map(([name, price]) => ({ "@type": "Offer", name, price, priceCurrency: "USD" })),
};

// Landing
const indexBody = fill(await readFile(join(HERE, "pages", "index.html"), "utf8"));
const faq = [...indexBody.matchAll(/<details><summary>(.*?)<\/summary><p>(.*?)<\/p><\/details>/g)].map(([, q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") } }));
await write("index.html", layout({
  path: "/", title: "ProveTheBuy: verify AI-agent orders and win the chargeback",
  description: "Open-source verifier for orders placed by AI agents. Checks Visa TAP, Mastercard Agent Pay and AP2 signatures and the shopper's signed limits at checkout, and keeps evidence for disputes.",
  body: indexBody, jsonld: [CODE, APPLD, { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq }],
}));

// Pricing and security
await write("pricing.html", layout({
  path: "/pricing", current: "pricing", title: "Pricing",
  description: "The verifier and CLI are free and open source. ProveTheBuy Cloud starts free for 1,000 verified orders a month; paid plans from $9 a month handle agent-order disputes on Stripe.",
  body: fill(await readFile(join(HERE, "pages", "pricing.html"), "utf8")), jsonld: [APPLD],
}));
await write("security.html", layout({
  path: "/security", title: "Security",
  description: "How ProveTheBuy protects your checkout: fails open, no card data, row-level isolation, hashed API keys and hash-chained evidence records.",
  body: fill(await readFile(join(HERE, "pages", "security.html"), "utf8")),
}));

// Agent Identity
await write("agent-identity.html", layout({
  path: "/agent-identity", current: "agent-identity", title: "Agent Identity: know which AI agent is buying",
  description: "Identify AI shopping agents like Muse, Instinct, Rufus, Perplexity and ChatGPT at your checkout. Cryptographic signature verification, mandate checking, and dispute evidence — not just bot detection.",
  body: fill(await readFile(join(HERE, "pages", "agent-identity.html"), "utf8")),
}));

// Agent Threat Check
await write("agent-threat-check.html", layout({
  path: "/agent-threat-check", current: "agent-threat-check", title: "Agent Threat Check: detect malicious agent frameworks",
  description: "Detect autonomous attack frameworks like ARTEX from server-side request sequences. Session stitching, 7 signal rules, 0-100 scoring — no client-side JavaScript, no device fingerprinting.",
  body: fill(await readFile(join(HERE, "pages", "agent-threat-check.html"), "utf8")),
}));

// Anti-triangulation fraud
const triBody = fill(await readFile(join(HERE, "pages", "triangulation.html"), "utf8"));
const triFaq = [...triBody.matchAll(/<details[^>]*>\s*<summary>(.*?)<span[^>]*>.*?<\/span><\/summary>\s*<p>(.*?)<\/p>\s*<\/details>/gs)].map(([, q, a]) => ({ "@type": "Question", name: q.replace(/<[^>]+>/g, "").trim(), acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "").trim() } }));
await write("triangulation.html", layout({
  path: "/triangulation", current: "triangulation", title: "Stop triangulation fraud in AI agent orders",
  description: "Signed checkout, recipient matching and cross-store pattern detection break every link in the triangulation fraud chain. Free verifyMerchant() for agent builders.",
  body: triBody, jsonld: triFaq.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: triFaq }] : [],
}));

// Docs
const md = markdown();
const docsDir = join(ROOT, "docs");
if (existsSync(join(docsDir, "images"))) await cp(join(docsDir, "images"), join(OUT, "docs", "images"), { recursive: true });
const full = [];
for (let i = 0; i < DOCS.length; i++) {
  const d = DOCS[i];
  const src = await readFile(join(docsDir, d.file), "utf8");
  full.push(`# ${d.title}\n\nSource: ${SITE}/docs/${d.slug}\n\n${src.replace(/^# .*\n/, "")}`);
  await write(`docs/${d.slug}.md`, src);
  const prev = DOCS[i - 1], next = DOCS[i + 1];
  const body = `<div class="wrap docs">${docsNav(d.slug)}<article class="prose">${md.parse(src)}
<div class="doc-foot"><span>${prev ? `<a href="/docs/${prev.slug}">Previous: ${esc(prev.nav)}</a>` : ""}</span><span><a href="${REPO}/edit/main/docs/${d.file}">Edit this page on GitHub</a></span><span>${next ? `<a href="/docs/${next.slug}">Next: ${esc(next.nav)}</a>` : ""}</span></div></article></div>`;
  await write(`docs/${d.slug}.html`, layout({
    path: `/docs/${d.slug}`, current: "docs", title: d.title, description: d.description, body, type: "article",
    extraHead: src.includes("```mermaid") ? MERMAID : "",
    jsonld: [
      { "@context": "https://schema.org", "@type": "TechArticle", headline: d.title, description: d.description, url: `${SITE}/docs/${d.slug}`, dateModified: TODAY, author: ORG, publisher: ORG },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Docs", item: `${SITE}/docs` }, { "@type": "ListItem", position: 2, name: d.nav, item: `${SITE}/docs/${d.slug}` }] },
    ],
  }));
}
// /docs itself
const docsIndex = `<div class="wrap docs">${docsNav("")}<article class="prose"><h1>ProveTheBuy docs</h1><p>Verify orders placed by AI agents at your checkout, and keep evidence that still checks out when the dispute arrives.</p>
${DOCS.map((d) => `<h3><a href="/docs/${d.slug}">${esc(d.nav)}</a></h3><p>${esc(d.description)}</p>`).join("\n")}</article></div>`;
await write("docs.html", layout({ path: "/docs", current: "docs", title: "Docs", description: "Documentation for ProveTheBuy: quickstart, CLI, protocols, policy, architecture and threat model.", body: docsIndex }));

// 404
await writePlayground();
await write("404.html", layout({ path: "/404", title: "Page not found", description: "This page doesn't exist.", body: `<div class="page-hero">${guilloche(320)}<div class="wrap"><h1>This page isn't on file.</h1><p>It may have moved. Try the <a href="/docs" style="color:var(--accent-light)">docs</a> or go back to the <a href="/" style="color:var(--accent-light)">home page</a>.</p></div></div>` }));

// Discovery files
const pages = ["/", "/pricing", "/security", "/agent-identity", "/agent-threat-check", "/triangulation", "/playground", "/docs", ...DOCS.map((d) => `/docs/${d.slug}`)];
await write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${SITE}${p}</loc><lastmod>${TODAY}</lastmod></url>`).join("\n")}\n</urlset>\n`);
await write("robots.txt", `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
await write(".well-known/security.txt", `Contact: mailto:security@provethebuy.com\nExpires: ${new Date(Date.now() + 365 * 864e5).toISOString()}\nPreferred-Languages: en\nCanonical: ${SITE}/.well-known/security.txt\nPolicy: ${REPO}/blob/main/SECURITY.md\n`);
await write("llms.txt", `# ProveTheBuy

> Open-source verifier for orders placed by AI agents. It checks the agent's HTTP message signature (RFC 9421, Web Bot Auth, Visa Trusted Agent Protocol), the shopper's signed mandate (Mastercard Verifiable Intent, AP2) and payment token limits at checkout, then keeps a hash-chained evidence record for chargebacks. TypeScript, Node.js 18.17+, Apache-2.0, no runtime dependencies.

- Install: \`npm install @provethebuy/verify\`
- Count agent traffic in a log: \`npx @provethebuy/cli traffic-check access.log\`
- Decisions: allow, step_up, block, not_agent. Starts in shadow mode (records only) and fails open.
- Anti-triangulation: signed checkout (\`verifyMerchant()\`) lets agents verify a store is real before paying. Recipient matching catches stolen-card orders. Cross-store detection flags triangulation rings.
- ProveTheBuy Cloud (${APP}) stores records and submits dispute evidence to Stripe. The verifier works without it.

## Docs

${DOCS.map((d) => `- [${d.nav}](${SITE}/docs/${d.slug}.md): ${d.description}`).join("\n")}

## Code

- [GitHub repository](${REPO}): verifier, CLI, playground, examples
- [Express example](${REPO}/tree/main/examples/express-checkout): a runnable shop and an agent that buys from it
- [Test vectors](${REPO}/tree/main/test-vectors): signed requests with expected decisions, for ports to other languages

## Anti-triangulation fraud

- [Triangulation fraud defence](${SITE}/triangulation): How signed checkout, recipient matching, and cross-store detection break triangulation fraud chains
- \`verifyMerchant(signedCart, domain)\`: Free, open-source function for shopping agents to verify a store is real before paying

## Optional

- [Pricing](${SITE}/pricing)
- [Security](${SITE}/security)
- [Anti-fraud](${SITE}/triangulation)
- [Full docs in one file](${SITE}/llms-full.txt)
`);
await write("llms-full.txt", full.join("\n\n---\n\n"));

console.log(`Built ${pages.length} pages into ${OUT}`);
