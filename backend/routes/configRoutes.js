const express = require("express");
const { saveConfig } = require("../controllers/configController");

const router = express.Router();

router.post("/config", saveConfig);

module.exports = router;
