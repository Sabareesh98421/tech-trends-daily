#!/usr/bin/env node
/**
 * Daily Verified Tech & AI Trends Fetcher (Node.js 18+, zero dependencies).
 * Pulls only from authorized official feeds + strictly domain-verified,
 * rumor-filtered, HTTP-checked high-signal community releases.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const UA = "zipydo-verified-tech-trends/1.0 (+official-rss-and-kev)";
const TIMEOUT_MS = 20_000;
const MAX_PER_FEED = 15;

const OFFICIAL_RSS_FEEDS = [
  // AI & ML Labs & Leaders
  { name: "OpenAI News", url: "https://openai.com/news/rss.xml", defaultCat: "AI & ML" },
  { name: "Google DeepMind (Demis Hassabis)", url: "https://deepmind.google/blog/rss.xml", defaultCat: "AI & ML" },
  { name: "Google AI Blog", url: "https://blog.google/technology/ai/rss/", defaultCat: "AI & ML" },
  { name: "Hugging Face Blog", url: "https://huggingface.co/blog/feed.xml", defaultCat: "AI & ML" },
  { name: "Apple ML Research", url: "https://machinelearning.apple.com/rss.xml", defaultCat: "AI & ML" },
  { name: "NVIDIA Developer", url: "https://developer.nvidia.com/blog/feed/", defaultCat: "AI & ML" },
  { name: "Sam Altman (OpenAI CEO)", url: "https://blog.samaltman.com/posts.atom", defaultCat: "AI & ML" },
  { name: "Andrej Karpathy", url: "https://karpathy.github.io/feed.xml", defaultCat: "AI & ML" },
  { name: "Simon Willison (AI Engineering)", url: "https://simonwillison.net/atom/everything/", defaultCat: "AI & ML" },
  { name: "arXiv cs.AI", url: "https://rss.arxiv.org/rss/cs.AI", defaultCat: "AI & ML", maxItems: 10 },
  // Computer Science, Software Engineering & Broad Tech Research
  { name: "MIT News Computing", url: "https://news.mit.edu/topic/mitcomputers-rss.xml", defaultCat: "Computer Science & Research" },
  { name: "IEEE Spectrum Computing", url: "https://spectrum.ieee.org/feeds/topic/computing.rss", defaultCat: "Computer Science & Research" },
  { name: "arXiv cs.SE (Software Eng)", url: "https://rss.arxiv.org/rss/cs.SE", defaultCat: "Computer Science & Research", maxItems: 10 },
  // Hardware, Chips, Quantum & Robotics
  { name: "arXiv cs.AR (Hardware Arch)", url: "https://rss.arxiv.org/rss/cs.AR", defaultCat: "Hardware, Chips & Quantum", maxItems: 10 },
  { name: "arXiv quant-ph (Quantum)", url: "https://rss.arxiv.org/rss/quant-ph", defaultCat: "Hardware, Chips & Quantum", maxItems: 10 },
  { name: "Linux Kernel Releases (Linus Torvalds)", url: "https://www.kernel.org/feeds/kdist.xml", defaultCat: "Hardware, Chips & Quantum" },
  { name: "arXiv cs.RO (Robotics)", url: "https://rss.arxiv.org/rss/cs.RO", defaultCat: "Robotics & Physical Computing", maxItems: 10 },
  // Databases, Cloud & Distributed Systems
  { name: "PostgreSQL Official News", url: "https://www.postgresql.org/news.rss", defaultCat: "Databases, Cloud & Distributed Systems" },
  { name: "arXiv cs.DB (Databases)", url: "https://rss.arxiv.org/rss/cs.DB", defaultCat: "Databases, Cloud & Distributed Systems", maxItems: 10 },
  { name: "arXiv cs.DC (Distributed)", url: "https://rss.arxiv.org/rss/cs.DC", defaultCat: "Databases, Cloud & Distributed Systems", maxItems: 10 },
  { name: "AWS Official Blog", url: "https://aws.amazon.com/blogs/aws/feed/", defaultCat: "Databases, Cloud & Distributed Systems" },
  { name: "Kubernetes Official Blog", url: "https://kubernetes.io/feed.xml", defaultCat: "Databases, Cloud & Distributed Systems" },
  { name: "CNCF Official Blog", url: "https://www.cncf.io/feed/", defaultCat: "Databases, Cloud & Distributed Systems" },
  { name: "Cloudflare Official Blog", url: "https://blog.cloudflare.com/rss/", defaultCat: "Databases, Cloud & Distributed Systems" },
  { name: "Meta Engineering (Mark Zuckerberg)", url: "https://engineering.fb.com/feed/", defaultCat: "Databases, Cloud & Distributed Systems" },
  { name: "Netflix TechBlog", url: "https://netflixtechblog.com/feed", defaultCat: "Databases, Cloud & Distributed Systems" },
  { name: "Werner Vogels (Amazon CTO)", url: "https://www.allthingsdistributed.com/atom.xml", defaultCat: "Databases, Cloud & Distributed Systems" },
  { name: "Vitalik Buterin (Cryptography/Systems)", url: "https://vitalik.eth.limo/feed.xml", defaultCat: "Databases, Cloud & Distributed Systems" },
  // Web, Browsers, Languages & Dev Tools
  { name: "V8 JS Engine Blog", url: "https://v8.dev/blog.atom", defaultCat: "Web, Languages & Dev Tools" },
  { name: "Mozilla Hacks", url: "https://hacks.mozilla.org/feed/", defaultCat: "Web, Languages & Dev Tools" },
  { name: "Go Official Blog", url: "https://go.dev/blog/feed.atom", defaultCat: "Web, Languages & Dev Tools" },
  { name: "Python Insider", url: "https://blog.python.org/feeds/posts/default", defaultCat: "Web, Languages & Dev Tools" },
  { name: "Node.js Official Blog", url: "https://nodejs.org/en/feed/blog.xml", defaultCat: "Web, Languages & Dev Tools" },
  { name: "Rust Official Blog", url: "https://blog.rust-lang.org/feed.xml", defaultCat: "Web, Languages & Dev Tools" },
  { name: "GitHub Official Blog", url: "https://github.blog/feed/", defaultCat: "Web, Languages & Dev Tools" },
  { name: "Martin Fowler (Software Architecture)", url: "https://martinfowler.com/feed.atom", defaultCat: "Web, Languages & Dev Tools" },
  // Cybersecurity (balanced slice, capped at 10 each)
  { name: "CISA Advisories", url: "https://www.cisa.gov/cybersecurity-advisories/all.xml", defaultCat: "Cybersecurity", status: "VERIFIED_CISA_ADVISORY", maxItems: 10 },
  { name: "Google Project Zero", url: "https://googleprojectzero.blogspot.com/feeds/posts/default", defaultCat: "Cybersecurity", maxItems: 10 },
  { name: "arXiv cs.CR (Security)", url: "https://rss.arxiv.org/rss/cs.CR", defaultCat: "Cybersecurity", maxItems: 10 },
  { name: "Bruce Schneier (Security)", url: "https://www.schneier.com/feed/atom/", defaultCat: "Cybersecurity", maxItems: 10 },
  { name: "Krebs on Security", url: "https://krebsonsecurity.com/feed/", defaultCat: "Cybersecurity", maxItems: 10 },
];

const OFFICIAL_GITHUB_ORGS = [
  { org: "xai-org", label: "xAI Official GitHub (Elon Musk)", defaultCat: "AI & ML" },
  { org: "anthropics", label: "Anthropic Official GitHub (Dario Amodei)", defaultCat: "AI & ML" },
  { org: "openai", label: "OpenAI Official GitHub", defaultCat: "AI & ML" },
  { org: "deepseek-ai", label: "DeepSeek Official GitHub", defaultCat: "AI & ML" },
  { org: "meta-llama", label: "Meta Llama Official GitHub", defaultCat: "AI & ML" },
];

const TRUSTED_PRIMARY_DOMAINS = [
  "arxiv.org", "github.com", "github.blog", "openai.com", "anthropic.com",
  "x.ai", "tesla.com", "spacex.com", "samaltman.com", "karpathy.github.io",
  "simonwillison.net", "allthingsdistributed.com", "martinfowler.com",
  "schneier.com", "krebsonsecurity.com", "vitalik.eth.limo",
  "deepmind.google", "blog.google", "research.google", "ai.meta.com",
  "engineering.fb.com", "microsoft.com", "aws.amazon.com", "cloudflare.com",
  "nvidia.com", "apple.com", "mozilla.org", "rust-lang.org", "python.org",
  "kernel.org", "kubernetes.io", "cisa.gov", "nist.gov", "huggingface.co",
  "pytorch.org", "nature.com", "science.org", "acm.org", "ieee.org",
  "ietf.org", "w3.org", "linuxfoundation.org", "docker.com", "postgresql.org",
];

const TRUSTED_TLD_SUFFIXES = [".gov", ".edu"];
const RUMOR_RE = /\b(rumou?r|leaked?|reportedly|allegedly|unconfirmed|speculation|gossip|sources say|insider claims|might be launching)\b/i;
const MARKETING_PR_RE = /\b(holiday|gifts? (developers|you)|prompts? to try|webinar|register now|weekly roundup|monthly roundup|latest .+ news we announced|podcast|customer story|case study|voluntary exit|business impact|lessons from|unlocking the potential|ambition to|digital sovereignty|helps sales teams|unlocks the .+ for the enterprise|expanding .+ access for|needs you|factory comeback|suppliers say|industrial expansion|partner spotlight|art of play|built together|how to choose the next|join .+ intensive|ignite \d{4}|re:invent|keynote recap|the demand for|moves? closer to better|for the enterprise|thought leadership|whitepaper|ebook|download our|free trial|sign up today)\b/i;
const SUPERLATIVE_CLAIM_RE = /(#1\b|\bnumber one\b|\bworld'?s (first|best|fastest|largest)\b|\bbest-in-class\b|\bunmatched\b|\brevolutionary\b|\bgame-?changer\b|\bone-(third|half|quarter) the cost\b|\b\d+x (faster|cheaper|better|more)\b|\b(beats|outperforms|crushes) (every|all|gpt|claude|gemini)\b)/i;
const CLAIM_EXTRACT_RE = /\b(CVE-\d{4}-\d{4,7}|\d+(?:\.\d+)?%|\$\d+(?:\.\d+)?\s?(?:[BMK]|billion|million)?|\d+x\b|#1\b)/gi;
const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "your", "their", "about", "more", "than",
  "have", "will", "been", "what", "when", "where", "which", "while", "using", "based", "over", "under",
  "introducing", "announcing", "new", "how", "why", "can", "are", "was", "were", "not", "all", "our",
  "official", "blog", "news", "release", "update", "model", "models", "system", "systems", "data",
]);
const AI_RE = /\b(ai|llm|gpt|claude|gemini|neural|transformer|diffusion|agentic|reasoning|inference|weights|multimodal|pytorch|machine learning)\b/i;
const SEC_RE = /\b(cve-\d{4}|zero-?day|vulnerab|exploit|ransomware|malware|cybersecurity|breach|prompt injection|jailbreak|advisory|kev)\b/i;
const HW_QUANTUM_RE = /\b(quantum|qubit|silicon|chip|gpu|npu|fpga|asic|semiconductor|risc-?v|processor|microarchitecture|kernel)\b/i;
const ROBOTICS_RE = /\b(robot|robotics|humanoid|autonomous vehicle|manipulation|actuator|drone|embodied)\b/i;
const DB_CLOUD_RE = /\b(postgres|database|sql|distributed|kubernetes|docker|cloud|consensus|storage engine|serverless|streaming)\b/i;
const WEB_DEV_RE = /\b(javascript|typescript|v8|wasm|webassembly|browser|css|html|python|golang|rust|compiler|node\.js|sdk)\b/i;
const BREAKTHROUGH_RE = /\b(introducing|announcing|launch|release|breakthrough|open-?source|open-?weight|state-of-the-art|zero-?day|cve-\d{4}|10x|100x|new architecture|quantum|kernel|gpu|chip|reasoning|agentic|general availability)\b/i;

function decodeEntities(str = "") {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isTrustedDomain(urlStr) {
  try {
    const host = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, "");
    if (TRUSTED_TLD_SUFFIXES.some((s) => host.endsWith(s))) return true;
    return TRUSTED_PRIMARY_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

function classify(title, summary, fallback) {
  // Keep explicit domain feed categories unless a strong title signal overrides them.
  if (fallback && fallback !== "General Tech") return fallback;
  const text = `${title} ${summary}`;
  if (ROBOTICS_RE.test(text)) return "Robotics & Physical Computing";
  if (HW_QUANTUM_RE.test(text)) return "Hardware, Chips & Quantum";
  if (DB_CLOUD_RE.test(text)) return "Databases, Cloud & Distributed Systems";
  if (WEB_DEV_RE.test(text)) return "Web, Languages & Dev Tools";
  if (SEC_RE.test(text)) return "Cybersecurity";
  if (AI_RE.test(text)) return "AI & ML";
  return "Computer Science & Research";
}

function scoreImpact({ title, summary, publishedAt, communityScore = 0 }) {
  // Equal base score for all verified sources — no category or CISA bias.
  let score = 55;
  const text = `${title} ${summary}`;
  if (BREAKTHROUGH_RE.test(text)) score += 18;
  if (communityScore >= 150) score += Math.min(18, Math.floor(Math.log10(communityScore) * 5));
  const ageDays = publishedAt ? (Date.now() - Date.parse(publishedAt)) / 86_400_000 : 30;
  if (!Number.isNaN(ageDays) && ageDays <= 3) score += 15;
  else if (!Number.isNaN(ageDays) && ageDays <= 14) score += 10;
  else if (!Number.isNaN(ageDays) && ageDays <= 30) score += 5;
  return Math.min(100, score);
}

async function fetchText(url, retries = 3) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (i + 1 < retries) await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw lastErr;
}

async function verifyUrlLive(url) {
  try {
    const res = await fetch(url, {
      method: "HEAD",
      headers: { "User-Agent": UA },
      redirect: "follow",
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok || res.status === 405) return true;
    return false;
  } catch {
    return false;
  }
}

function parseRssOrAtom(xml) {
  const items = [];
  const rssBlocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const blk of rssBlocks) {
    const pick = (tag) => decodeEntities((blk.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i")) || [])[1] || "");
    const title = pick("title");
    const link = pick("link") || pick("guid");
    const pubDate = pick("pubDate") || pick("dc:date");
    const summary = pick("description").slice(0, 1200);
    if (title && link.startsWith("http")) items.push({ title, url: link, publishedAt: toIso(pubDate), summary });
  }
  if (items.length) return items;

  const atomBlocks = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
  for (const blk of atomBlocks) {
    const pick = (tag) => decodeEntities((blk.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i")) || [])[1] || "");
    const title = pick("title");
    const hrefMatch = blk.match(/<link[^>]+href=["']([^"']+)["'][^>]*>/i);
    const link = hrefMatch ? decodeEntities(hrefMatch[1]) : "";
    const pubDate = pick("published") || pick("updated");
    const summary = (pick("summary") || pick("content")).slice(0, 1200);
    if (title && link.startsWith("http")) items.push({ title, url: link, publishedAt: toIso(pubDate), summary });
  }
  return items;
}

function toIso(dateStr) {
  if (!dateStr) return "";
  const ts = Date.parse(dateStr);
  return Number.isNaN(ts) ? "" : new Date(ts).toISOString();
}

async function fetchCisaKev(limit = 60) {
  const url = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
  const data = JSON.parse(await fetchText(url));
  const vulns = (data.vulnerabilities || [])
    .sort((a, b) => String(b.dateAdded).localeCompare(String(a.dateAdded)))
    .slice(0, limit);
  return vulns.map((v) => ({
    title: `${v.cveID}: ${v.vendorProject} ${v.product} — ${v.vulnerabilityName}`,
    url: `https://nvd.nist.gov/vuln/detail/${v.cveID}`,
    source: "CISA KEV Catalog",
    category: classify(v.vulnerabilityName, v.shortDescription || "", "Cybersecurity"),
    published_at: v.dateAdded ? `${v.dateAdded}T00:00:00.000Z` : "",
    verification_status: "VERIFIED_CISA_ADVISORY",
    community_score: 0,
    summary: `${v.shortDescription || ""} Required action: ${v.requiredAction || ""}`.trim().slice(0, 1200),
  }));
}

async function fetchOfficialGitHubOrgs(feedErrors) {
  const out = [];
  await Promise.all(
    OFFICIAL_GITHUB_ORGS.map(async ({ org, label, defaultCat }) => {
      try {
        const repos = JSON.parse(
          await fetchText(`https://api.github.com/orgs/${org}/repos?sort=pushed&per_page=8`),
        );
        for (const r of repos) {
          if (!r || !r.html_url || r.fork) continue;
          const desc = r.description || `Official repository update by ${org} (${r.language || "multi-language"}).`;
          out.push({
            title: `${r.full_name}: ${desc.slice(0, 120)}`,
            url: r.html_url,
            source: label,
            category: classify(r.name, desc, defaultCat),
            published_at: r.pushed_at || r.updated_at || "",
            verification_status: "VERIFIED_OFFICIAL_SOURCE",
            community_score: r.stargazers_count || 0,
            summary: `${desc} | Stars: ${r.stargazers_count || 0} | Language: ${r.language || "N/A"} | Topics: ${(r.topics || []).join(", ")}`.slice(0, 1200),
          });
        }
      } catch (err) {
        feedErrors.push(`${label}: ${err.message}`);
      }
    }),
  );
  return out;
}

async function fetchVerifiedCommunityHN(rejectedLog) {
  const topIds = JSON.parse(await fetchText("https://hacker-news.firebaseio.com/v0/topstories.json")).slice(0, 120);
  const stories = await Promise.all(
    topIds.map((id) =>
      fetchText(`https://hacker-news.firebaseio.com/v0/item/${id}.json`)
        .then((t) => JSON.parse(t))
        .catch(() => null),
    ),
  );

  const verified = [];
  for (const s of stories) {
    if (!s || !s.url || !s.title) continue;
    if ((s.score || 0) < 100) continue;
    if (RUMOR_RE.test(s.title)) {
      rejectedLog.push({ title: s.title, url: s.url, reason: "RUMOR_OR_SPECULATION_LANGUAGE" });
      continue;
    }
    if (MARKETING_PR_RE.test(s.title)) {
      rejectedLog.push({ title: s.title, url: s.url, reason: "MARKETING_OR_PR_FLUFF" });
      continue;
    }
    if (!isTrustedDomain(s.url)) {
      rejectedLog.push({ title: s.title, url: s.url, reason: "NON_PRIMARY_OR_UNTRUSTED_DOMAIN" });
      continue;
    }
    const live = await verifyUrlLive(s.url);
    if (!live) {
      rejectedLog.push({ title: s.title, url: s.url, reason: "URL_VERIFICATION_FAILED" });
      continue;
    }
    verified.push({
      title: s.title,
      url: s.url,
      source: `Hacker News (Verified Primary: ${new URL(s.url).hostname})`,
      category: classify(s.title, "", "General Tech"),
      published_at: s.time ? new Date(s.time * 1000).toISOString() : "",
      verification_status: "VERIFIED_COMMUNITY_PRIMARY_DOMAIN",
      community_score: s.score,
      summary: `HN score ${s.score} | ${s.descendants || 0} comments | Primary source verified live.`,
    });
  }
  return verified;
}

function csvEscape(v) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function extractClaims(title, summary) {
  const matches = `${title} ${summary}`.match(CLAIM_EXTRACT_RE) || [];
  return [...new Set(matches.map((m) => m.trim()))].slice(0, 8);
}

function topicTokens(title) {
  const toks = title
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return new Set(toks);
}

function crossVerifyItems(items, rejectedLog) {
  // Build entity/CVE & keyword index across independent domains for real cross-source corroboration.
  const cveIndex = new Map();
  const domainOf = (u) => {
    try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
  };
  const enriched = items.map((it) => {
    const domain = domainOf(it.url);
    const claims = extractClaims(it.title, it.summary);
    const cves = claims.filter((c) => /^CVE-/i.test(c)).map((c) => c.toUpperCase());
    for (const cve of cves) {
      if (!cveIndex.has(cve)) cveIndex.set(cve, new Set());
      cveIndex.get(cve).add(`${it.source} (${domain})`);
    }
    return { ...it, _domain: domain, _claims: claims, _cves: cves, _tokens: topicTokens(it.title) };
  });

  const passed = [];
  for (const it of enriched) {
    const corroborators = new Set();
    // 1. Exact CVE cross-source corroboration
    for (const cve of it._cves) {
      for (const s of cveIndex.get(cve) || []) {
        if (!s.includes(`(${it._domain})`)) corroborators.add(s);
      }
    }
    // 2. Multi-token independent domain corroboration (>=3 rare shared tokens across distinct domains)
    if (it._tokens.size >= 3) {
      for (const other of enriched) {
        if (other._domain === it._domain) continue;
        let shared = 0;
        for (const t of it._tokens) if (other._tokens.has(t)) shared++;
        if (shared >= 3) corroborators.add(other.source);
      }
    }

    const corrList = [...corroborators].slice(0, 5);
    const hasSuperlative = SUPERLATIVE_CLAIM_RE.test(`${it.title} ${it.summary}`);

    // Hard gate: block single-source uncorroborated superlative/competitive vendor claims
    if (hasSuperlative && corrList.length === 0) {
      rejectedLog.push({
        title: it.title,
        url: it.url,
        reason: "UNCORROBORATED_SUPERLATIVE_CLAIM",
        claims: it._claims,
      });
      continue;
    }

    let crossStatus = "PRIMARY_SOURCE_FACTUAL";
    if (corrList.length > 0) crossStatus = "CROSS_VERIFIED_MULTI_SOURCE";
    else if (it.verification_status === "VERIFIED_CISA_ADVISORY" || it._domain === "kernel.org" || it._domain === "github.com") {
      crossStatus = "VERIFIED_PRIMARY_REGISTRY";
    } else if (it._domain === "arxiv.org") {
      crossStatus = "PRIMARY_PREPRINT_BENCHMARK";
    }

    const { _domain, _claims, _cves, _tokens, ...clean } = it;
    passed.push({
      ...clean,
      cross_verification_status: crossStatus,
      corroborating_sources: corrList.join("; ") || "None (Single Primary Source)",
      claims_detected: _claims.join(", ") || "None",
    });
  }
  return passed;
}

function verifyOutput(items) {
  const seen = new Set();
  for (const it of items) {
    if (!it.title || !it.url.startsWith("https://")) throw new Error(`Invalid item: ${it.url}`);
    if (!it.verification_status.startsWith("VERIFIED_")) throw new Error(`Unverified item leaked: ${it.title}`);
    if (!it.cross_verification_status) throw new Error(`Missing cross_verification_status: ${it.title}`);
    if (RUMOR_RE.test(it.title)) throw new Error(`Rumor item leaked: ${it.title}`);
    if (MARKETING_PR_RE.test(it.title)) throw new Error(`Marketing PR item leaked: ${it.title}`);
    if (seen.has(it.url)) throw new Error(`Duplicate URL: ${it.url}`);
    seen.add(it.url);
  }
}

async function main() {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const feedErrors = [];
  const rejectedLog = [];
  const rawItems = [];

  // 1. Official RSS/Atom feeds in batches of 6 to avoid concurrent connection drops
  for (let i = 0; i < OFFICIAL_RSS_FEEDS.length; i += 6) {
    await Promise.all(
      OFFICIAL_RSS_FEEDS.slice(i, i + 6).map(async (feed) => {
        try {
          const xml = await fetchText(feed.url);
          const parsed = parseRssOrAtom(xml).slice(0, feed.maxItems || MAX_PER_FEED);
          for (const p of parsed) {
            if (RUMOR_RE.test(p.title)) {
              rejectedLog.push({ title: p.title, url: p.url, reason: "RUMOR_FILTER_ON_FEED" });
              continue;
            }
            if (MARKETING_PR_RE.test(p.title)) {
              rejectedLog.push({ title: p.title, url: p.url, reason: "MARKETING_OR_PR_FLUFF" });
              continue;
            }
            rawItems.push({
              title: p.title,
              url: p.url,
              source: feed.name,
              category: classify(p.title, p.summary, feed.defaultCat),
              published_at: p.publishedAt,
              verification_status: feed.status || "VERIFIED_OFFICIAL_SOURCE",
              community_score: 0,
              summary: p.summary,
            });
          }
        } catch (err) {
          feedErrors.push(`${feed.name}: ${err.message}`);
        }
      }),
    );
  }

  // 2. CISA KEV official JSON catalog (latest 10, balanced with all other tech domains)
  try {
    rawItems.push(...(await fetchCisaKev(10)));
  } catch (err) {
    feedErrors.push(`CISA KEV Catalog: ${err.message}`);
  }

  // 3. Official AI Lab GitHub repos (xAI / Elon Musk, Anthropic, OpenAI, DeepSeek, Meta Llama)
  rawItems.push(...(await fetchOfficialGitHubOrgs(feedErrors)));

  // 4. Strictly verified high-signal HN primary-domain items
  try {
    rawItems.push(...(await fetchVerifiedCommunityHN(rejectedLog)));
  } catch (err) {
    feedErrors.push(`Hacker News API: ${err.message}`);
  }

  // Deduplicate by URL, normalize https, score, and sort by impact_score desc then date desc
  const dedup = new Map();
  for (const it of rawItems) {
    const url = it.url.replace(/^http:\/\//i, "https://");
    if (dedup.has(url)) continue;
    const item = {
      ...it,
      url,
      impact_score: scoreImpact({
        title: it.title,
        summary: it.summary,
        publishedAt: it.published_at,
        verificationStatus: it.verification_status,
        communityScore: it.community_score,
      }),
      fetched_at: new Date().toISOString(),
    };
    dedup.set(url, item);
  }

  const crossVerified = crossVerifyItems([...dedup.values()], rejectedLog);
  const verifiedItems = crossVerified.sort(
    (a, b) => b.impact_score - a.impact_score || b.published_at.localeCompare(a.published_at),
  );
  verifyOutput(verifiedItems);

  const cols = [
    "impact_score", "category", "verification_status", "cross_verification_status",
    "corroborating_sources", "claims_detected", "source",
    "published_at", "title", "url", "community_score", "summary", "fetched_at",
  ];
  const csvText = [
    cols.join(","),
    ...verifiedItems.map((it) => cols.map((c) => csvEscape(it[c])).join(",")),
  ].join("\n") + "\n";
  const outDirs = [path.join(DATA_DIR, dateStamp), path.join(DATA_DIR, "latest")];
  for (const dir of outDirs) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "verified_tech_trends.json"), JSON.stringify(verifiedItems, null, 2));
    fs.writeFileSync(path.join(dir, "verified_tech_trends.csv"), csvText);
    fs.writeFileSync(path.join(dir, "rejected_audit.json"), JSON.stringify(rejectedLog, null, 2));
    const oldMd = path.join(dir, "daily_digest.md");
    if (fs.existsSync(oldMd)) fs.unlinkSync(oldMd);
  }
  execFileSync("python3", [path.join(__dirname, "export_trends_xlsx.py"), ...outDirs], { stdio: "inherit" });

  console.log(
    `[OK] Verified ${verifiedItems.length} trends (${rejectedLog.length} rejected, ${feedErrors.length} feed errors) -> data/${dateStamp}/verified_tech_trends.xlsx`,
  );
  if (feedErrors.length) console.log("Feed notes:", feedErrors.join(" | "));
}

main().catch((err) => {
  console.error("[FATAL]", err);
  process.exit(1);
});
