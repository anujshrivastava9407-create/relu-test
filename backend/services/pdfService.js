const fs = require("fs/promises");
const path = require("path");
const { jsPDF } = require("jspdf");

const pdfDir = path.join(__dirname, "..", "pdf");

async function createCompanyPdf({ id, company = {}, report = {}, generatedAt }) {
  await fs.mkdir(pdfDir, { recursive: true });
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const page = { width: doc.internal.pageSize.getWidth(), height: doc.internal.pageSize.getHeight() };
  const margin = 54;
  const accent = [245, 185, 66];
  const dark = [12, 12, 14];
  const muted = [82, 82, 91];
  const companyName = company.companyName || report.companyName || "Company";

  drawCover(doc, page, companyName, generatedAt, accent, dark);
  doc.addPage();
  doc.lastAutoY = 72;

  addSection(doc, page, margin, "Company Information", [
    `Company Name: ${companyName}`,
    `Website: ${company.website || report.website || "Unavailable"}`,
    `Phone Number: ${company.phoneNumber || report.phoneNumber || "Unavailable"}`,
    `Address: ${company.address || report.address || "Unavailable"}`
  ].join("\n"), accent, dark, muted);

  addSection(doc, page, margin, "Company Summary", report.companySummary || company.description, accent, dark, muted);
  addSection(doc, page, margin, "Products / Services", stringifyList(report.productsServices || company.productsServices), accent, dark, muted);
  addSection(doc, page, margin, "AI-generated Pain Points", stringifyList(report.painPoints || company.painPoints), accent, dark, muted);
  addSection(doc, page, margin, "Competitor Information", stringifyCompetitors(report.competitors || company.competitors), accent, dark, muted);
  addSection(doc, page, margin, "Crawled Pages", stringifyList((company.crawledPages || []).map((page) => `${page.title} - ${page.url}`)), accent, dark, muted);
  addSection(doc, page, margin, "Supporting Public Sources", stringifyList((company.publicSources || []).map((source) => `${source.title} - ${source.url}`)), accent, dark, muted);

  addFooters(doc, page, companyName, accent, muted);

  const fileName = `${safeFileName(companyName)}_Report_${id}.pdf`;
  const filePath = path.join(pdfDir, fileName);
  await fs.writeFile(filePath, Buffer.from(doc.output("arraybuffer")));
  return { path: filePath, url: `/reports/${fileName}`, fileName };
}

function drawCover(doc, page, companyName, generatedAt, accent, dark) {
  doc.setFillColor(...dark);
  doc.rect(0, 0, page.width, page.height, "F");
  doc.setFillColor(...accent);
  doc.roundedRect(54, 78, 64, 64, 12, 12, "F");
  doc.setTextColor(10, 10, 12);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(companyName.slice(0, 2).toUpperCase(), 75, 118);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(42);
  doc.text(split(doc, `${companyName} Company Research Report`, 470), 54, 218);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.setTextColor(170, 170, 180);
  doc.text("Company information, products/services, pain points, and competitors", 54, 340);
  doc.text(`Generated: ${new Date(generatedAt).toLocaleString()}`, 54, 364);
  doc.setDrawColor(...accent);
  doc.setLineWidth(2);
  doc.line(54, 404, 260, 404);
}

function addSection(doc, page, margin, title, content, accent, dark, muted) {
  let y = doc.lastAutoY || 72;
  if (y > page.height - 170) {
    doc.addPage();
    y = 72;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...dark);
  doc.text(title, margin, y);
  doc.setDrawColor(...accent);
  doc.line(margin, y + 10, margin + 92, y + 10);

  y += 34;
  const lines = split(doc, content || "Unavailable", page.width - margin * 2);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(...muted);

  lines.forEach((line) => {
    if (y > page.height - 84) {
      doc.addPage();
      y = 72;
    }
    doc.text(line, margin, y);
    y += 15;
  });

  doc.lastAutoY = y + 18;
}

function addFooters(doc, page, companyName, accent, muted) {
  const pages = doc.getNumberOfPages();
  for (let i = 2; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(228, 228, 235);
    doc.line(54, page.height - 48, page.width - 54, page.height - 48);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    doc.text(companyName, 54, page.height - 28);
    doc.setTextColor(...accent);
    doc.text(`${i} / ${pages}`, page.width - 86, page.height - 28);
  }
}

function stringifyList(value) {
  const items = Array.isArray(value) ? value : value ? [value] : [];
  return items.length ? items.map((item) => `- ${stringify(item)}`).join("\n") : "Unavailable";
}

function stringifyCompetitors(value) {
  const items = Array.isArray(value) ? value : [];
  return items.length
    ? items.map((item) => `- ${item.companyName || item.name || "Competitor"}: ${item.website || "Website unavailable"}`).join("\n")
    : "Unavailable";
}

function stringify(value) {
  if (typeof value === "object" && value) {
    return Object.entries(value).map(([key, item]) => `${label(key)}: ${stringify(item)}`).join("; ");
  }
  return String(value || "");
}

function split(doc, text, width) {
  return doc.splitTextToSize(String(text), width);
}

function label(value) {
  return value.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase());
}

function safeFileName(value) {
  return String(value).replace(/[^a-z0-9]/gi, "_");
}

module.exports = { createCompanyPdf };
