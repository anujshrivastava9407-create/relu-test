const IMPORTANT_PATHS = [
  "",
  "about",
  "about-us",
  "products",
  "product",
  "services",
  "solutions",
  "pricing",
  "contact",
  "contact-us"
];

async function crawlWebsite(startUrl, maxPages = 8) {
  const root = normalizeRoot(startUrl);
  const discovered = new Set(IMPORTANT_PATHS.map((path) => new URL(path, root).href));
  const visited = new Set();
  const pages = [];

  while (discovered.size && pages.length < maxPages) {
    const url = [...discovered].find((item) => !visited.has(item));
    if (!url) break;
    visited.add(url);
    if (shouldSkip(url)) continue;

    const page = await fetchPage(url);
    if (!page) continue;
    pages.push(page);

    for (const link of page.links) {
      if (pages.length + discovered.size > 40) break;
      if (isSameSite(root, link) && isImportant(link) && !shouldSkip(link)) {
        discovered.add(stripHash(link));
      }
    }
  }

  return {
    root,
    pages,
    combinedText: pages.map((page) => `Page: ${page.title}\nURL: ${page.url}\n${page.text}`).join("\n\n").slice(0, 28000),
    contact: extractContact(pages)
  };
}

async function fetchPage(url) {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "CompanyIntelAI/1.0 (+https://localhost)",
        Accept: "text/html,application/xhtml+xml"
      }
    });
    clearTimeout(timeout);

    const contentType = response.headers.get("content-type") || "";
    if (!response.ok || !contentType.includes("text/html")) return null;

    const html = await response.text();
    return {
      url,
      title: extractTitle(html) || url,
      text: extractMeaningfulText(html),
      links: extractLinks(html, url)
    };
  } catch {
    return null;
  }
}

function extractMeaningfulText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 7000);
}

function extractTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? extractMeaningfulText(match[1]).slice(0, 120) : "";
}

function extractLinks(html, baseUrl) {
  const links = [];
  const pattern = /<a\s+[^>]*href=["']([^"']+)["']/gi;
  let match;
  while ((match = pattern.exec(html))) {
    try {
      const href = match[1];
      if (/^(mailto:|tel:|javascript:|#)/i.test(href)) continue;
      links.push(stripHash(new URL(href, baseUrl).href));
    } catch {}
  }
  return [...new Set(links)];
}

function isImportant(url) {
  return /about|product|service|solution|contact|pricing|company|platform/i.test(new URL(url).pathname);
}

function shouldSkip(url) {
  return /login|signin|signup|register|account|cart|checkout|privacy|terms|legal|cookie|blog|news|careers|jobs|support|docs|developer/i.test(url);
}

function isSameSite(root, url) {
  try {
    const rootHost = new URL(root).hostname.replace(/^www\./, "");
    const urlHost = new URL(url).hostname.replace(/^www\./, "");
    return rootHost === urlHost;
  } catch {
    return false;
  }
}

function normalizeRoot(value) {
  const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  return `${url.protocol}//${url.hostname}/`;
}

function stripHash(value) {
  const url = new URL(value);
  url.hash = "";
  return url.href;
}

function extractContact(pages) {
  const text = pages.map((page) => page.text).join(" ");
  const phone = text.match(/(?:\+?\d[\d\s().-]{7,}\d)/);
  const addressHint = text.match(/(?:address|headquarters|office)\s*:?\s*([^.!?]{20,180})/i);
  return {
    phoneNumber: phone ? phone[0].trim() : "",
    address: addressHint ? addressHint[1].trim() : ""
  };
}

module.exports = { crawlWebsite };
