const { getRuntimeConfig } = require("./configService");

async function resolveCompanyWebsite(query) {
  if (isUrl(query)) return normalizeUrl(query);

  const config = await getRuntimeConfig();
  ensureSerper(config);
  const result = await serperSearch(`${query} official website`, config.serperApiKey, 10);
  const kgWebsite = result.knowledgeGraph?.website;
  if (kgWebsite) return normalizeUrl(kgWebsite);

  const organic = result.organic || [];
  const official = organic.find((item) => isLikelyOfficialResult(item.link, query));
  if (official?.link) return normalizeUrl(official.link);

  const fallback = organic.find((item) => !isBlockedDomain(item.link));
  if (fallback?.link) return normalizeUrl(fallback.link);

  const error = new Error("Company website could not be identified from Serper results.");
  error.status = 404;
  throw error;
}

async function collectSearchResearch({ query, website, companyName }) {
  const config = await getRuntimeConfig();
  ensureSerper(config);
  const domain = safeHostname(website);
  const searches = await Promise.all([
    serperSearch(`${companyName || query} phone address products services`, config.serperApiKey, 10),
    serperSearch(`${companyName || query} competitors same industry same country website`, config.serperApiKey, 10),
    serperSearch(`site:${domain} contact OR about OR products OR services OR solutions OR pricing`, config.serperApiKey, 10)
  ]);

  const organic = searches.flatMap((item) => item.organic || []);
  const knowledgeGraph = searches.map((item) => item.knowledgeGraph).filter(Boolean)[0] || {};

  return {
    knowledgeGraph,
    phoneNumber: knowledgeGraph.attributes?.Phone || knowledgeGraph.attributes?.CustomerService || "",
    address: knowledgeGraph.attributes?.Address || knowledgeGraph.attributes?.Headquarters || "",
    snippets: organic.map((item) => ({
      title: item.title,
      link: item.link,
      snippet: item.snippet
    })).slice(0, 30),
    competitorCandidates: extractCompetitorCandidates(organic),
    publicSources: organic.slice(0, 16).map((item) => ({
      title: item.title,
      url: item.link,
      summary: item.snippet
    }))
  };
}

async function serperSearch(q, apiKey, num = 10) {
  const response = await fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: {
      "X-API-KEY": apiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ q, num })
  });

  if (!response.ok) {
    const text = await response.text();
    const error = new Error(response.status === 401 ? "Invalid Serper API key." : `Serper search failed: ${text}`);
    error.status = response.status === 401 ? 401 : 502;
    throw error;
  }

  return response.json();
}

function ensureSerper(config) {
  if (!config.serperApiKey) {
    const error = new Error("Serper API key is missing. Add it in API Settings or .env.");
    error.status = 400;
    throw error;
  }
}

function extractCompetitorCandidates(items) {
  return items
    .filter((item) => /competitor|alternative|similar|rival|vs\.?|top companies|best/i.test(`${item.title} ${item.snippet}`))
    .slice(0, 10)
    .map((item) => ({ title: item.title, website: item.link, summary: item.snippet }));
}

function isLikelyOfficialResult(link, query) {
  if (!link || isBlockedDomain(link)) return false;
  const host = safeHostname(link).replace(/^www\./, "");
  const cleanQuery = query.toLowerCase().replace(/[^a-z0-9]/g, "");
  const cleanHost = host.split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  return cleanQuery.includes(cleanHost) || cleanHost.includes(cleanQuery.slice(0, Math.min(cleanQuery.length, 12)));
}

function isBlockedDomain(link = "") {
  return /linkedin|twitter|x\.com|facebook|instagram|wikipedia|crunchbase|glassdoor|indeed|youtube|bloomberg|reuters/i.test(link);
}

function normalizeUrl(value) {
  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  const url = new URL(withProtocol);
  return `${url.protocol}//${url.hostname}${url.pathname === "/" ? "" : url.pathname}`;
}

function isUrl(value) {
  return /^https?:\/\//i.test(value) || /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(value);
}

function safeHostname(value) {
  try {
    return new URL(normalizeUrl(value)).hostname;
  } catch {
    return "";
  }
}

module.exports = { resolveCompanyWebsite, collectSearchResearch };
