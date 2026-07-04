const { sendReportToDiscord, testDiscordConnection } = require("../services/discordService");

async function sendDiscord(req, res, next) {
  try {
    const result = await sendReportToDiscord(req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

async function testDiscord(req, res, next) {
  try {
    const result = await testDiscordConnection();
    res.json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = { sendDiscord, testDiscord };
