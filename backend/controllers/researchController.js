const { resolveCompanyWebsite, collectSearchResearch } = require("../services/serperService");
const { crawlWebsite } = require("../services/crawlerService");
const { generateAiReport } = require("../services/openRouterService");
const { createCompanyPdf } = require("../services/pdfService");
const { sendReportToDiscord } = require("../services/discordService");
const { validateCompanyQuery } = require("../services/validationService");

async function researchCompany(req, res, next) {
  try {
    const query = validateCompanyQuery(req.body.query);
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const generatedAt = new Date().toISOString();

    const website = await resolveCompanyWebsite(query);
    const crawl = await crawlWebsite(website);
    const companyName = inferCompanyName(query, website);
    const search = await collectSearchResearch({ query, website, companyName });
    const researchData = {
      query,
      website,
      companyName: search.knowledgeGraph?.title || companyName,
      description: search.knowledgeGraph?.description || "",
      phoneNumber: search.phoneNumber || crawl.contact.phoneNumber,
      address: search.address || crawl.contact.address,
      crawledPages: crawl.pages.map((page) => ({ title: page.title, url: page.url, text: page.text.slice(0, 1200) })),
      websiteText: crawl.combinedText,
      publicSources: search.publicSources,
      competitorCandidates: search.competitorCandidates
    };

    const report = await generateAiReport(researchData);
    const company = {
      companyName: report.companyName || researchData.companyName,
      website: report.website || website,
      phoneNumber: report.phoneNumber || researchData.phoneNumber || "Unavailable",
      address: report.address || researchData.address || "Unavailable",
      description: report.companySummary || researchData.description || "Unavailable",
      productsServices: report.productsServices || [],
      painPoints: report.painPoints || [],
      competitors: report.competitors || [],
      crawledPages: researchData.crawledPages,
      publicSources: researchData.publicSources
    };

    const pdf = await createCompanyPdf({ id, company, report, generatedAt });

    let discord = { ok: false, error: "Discord upload was not attempted." };
    try {
      discord = await sendReportToDiscord({
        companyName: company.companyName,
        companyWebsite: company.website,
        generatedAt,
        pdfPath: pdf.path
      });
    } catch (error) {
      console.warn("Discord upload failed:", error.message);
      discord = { ok: false, error: error.publicMessage || error.message };
    }

    const payload = {
      id,
      generatedAt,
      company,
      report,
      pdfUrl: pdf.url,
      discord
    };

    res.json(payload);
  } catch (error) {
    next(error);
  }
}

async function generatePdfOnly(req, res, next) {
  try {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const generatedAt = new Date().toISOString();
    const pdf = await createCompanyPdf({ id, company: req.body.company, report: req.body.report, generatedAt });
    res.json(pdf);
  } catch (error) {
    next(error);
  }
}

module.exports = { researchCompany, generatePdfOnly };

function inferCompanyName(query, website) {
  if (!/^https?:\/\//i.test(query) && !/^[a-z0-9.-]+\.[a-z]{2,}/i.test(query)) return query;
  try {
    return new URL(website).hostname.replace(/^www\./, "").split(".")[0];
  } catch {
    return query;
  }
}
