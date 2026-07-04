const express = require("express");
const { sendDiscord, testDiscord } = require("../controllers/discordController");

const router = express.Router();

router.post("/send-discord", sendDiscord);
router.post("/send-discord/test", testDiscord);

module.exports = router;
