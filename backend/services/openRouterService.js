const { getRuntimeConfig } = require("./configService");

async function generateAiReport(researchData) {
  const config = await getRuntimeConfig();
  if (!config.openRouterApiKey) {
    const error = new Error("OpenRouter API key is missing. Add it in API Settings or .env.");
    error.status = 400;
    throw error;
  }

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.openRouterApiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.APP_BASE_URL || "http://localhost:3000",
      "X-Title": "CompanyIntel AI"
    },
    body: JSON.stringify({
      model: config.aiModel,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content: "You are a precise company research analyst. Return only valid JSON. Use the supplied website crawl and public search evidence. If a fact is unavailable, write \"Unavailable\". Do not invent phone numbers, addresses, or websites."
        },
        {
          role: "user",
          content: buildPrompt(researchData)
        }
      ]
    })
  });

  if (!response.ok) {
    const text = await response.text();
    const error = new Error(response.status === 401 ? "Invalid OpenRouter API key." : `OpenRouter analysis failed: ${text}`);
    error.status = response.status === 401 ? 401 : 502;
    throw error;
  }

  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content || "{}";
  try {
    return normalizeReport(JSON.parse(extractJson(content)), researchData);
  } catch {
    return fallbackReport(researchData, content);
  }
}

function buildPrompt(researchData) {
  return `Create a compact AI company research report.

Required JSON schema:
{
  "companyName": "string",
  "website": "string",
  "phoneNumber": "string",
  "address": "string",
  "companySummary": "string",
  "productsServices": ["string"],
  "painPoints": ["string"],
  "competitors": [{ "companyName": "string", "website": "string" }],
  "supportingNotes": ["string"]
}

Competitors must operate in the same country, same industry, or offer similar products/services whenever evidence supports that. Include competitor websites when available.

Research data:
${JSON.stringify(researchData, null, 2)}`;
}

function normalizeReport(report, researchData) {
  return {
    companyName: report.companyName || researchData.companyName || "Unavailable",
    website: report.website || researchData.website || "Unavailable",
    phoneNumber: report.phoneNumber || researchData.phoneNumber || "Unavailable",
    address: report.address || researchData.address || "Unavailable",
    companySummary: report.companySummary || "Unavailable",
    productsServices: asArray(report.productsServices),
    painPoints: asArray(report.painPoints),
    competitors: asArray(report.competitors).map((item) => ({
      companyName: item.companyName || item.name || "Unavailable",
      website: item.website || item.url || ""
    })),
    supportingNotes: asArray(report.supportingNotes)
  };
}

function fallbackReport(researchData, rawContent) {
  return {
    companyName: researchData.companyName || "Unavailable",
    website: researchData.website || "Unavailable",
    phoneNumber: researchData.phoneNumber || "Unavailable",
    address: researchData.address || "Unavailable",
    companySummary: rawContent || researchData.description || "Unavailable",
    productsServices: [],
    painPoints: [],
    competitors: researchData.competitorCandidates || [],
    supportingNotes: ["AI response could not be parsed as JSON."]
  };
}

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function extractJson(content) {
  const text = String(content).trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    return text.slice(start, end + 1);
  }

  return text;
}

module.exports = { generateAiReport };
