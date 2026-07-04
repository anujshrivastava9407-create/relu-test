const express = require("express");
const { researchCompany, generatePdfOnly } = require("../controllers/researchController");

const router = express.Router();

router.post("/research", researchCompany);
router.post("/generate-pdf", generatePdfOnly);

module.exports = router;
