function cleanString(value) {
  return String(value || "").replace(/[<>]/g, "").trim();
}

function validateCompanyQuery(value) {
  const query = cleanString(value);
  if (!query) {
    const error = new Error("Enter a company name or website URL.");
    error.status = 400;
    throw error;
  }
  if (query.length > 180) {
    const error = new Error("Search query is too long.");
    error.status = 400;
    throw error;
  }
  return query;
}

module.exports = { cleanString, validateCompanyQuery };
