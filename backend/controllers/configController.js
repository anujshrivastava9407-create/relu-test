const { saveConfig: persistConfig } = require("../services/configService");
const { cleanString } = require("../services/validationService");

async function saveConfig(req, res, next) {
  try {
    const type = cleanString(req.body.type);
    if (!["api", "discord"].includes(type)) {
      return res.status(400).json({ error: "Invalid configuration type." });
    }

    const payload = {};
    for (const [key, value] of Object.entries(req.body)) {
      if (key !== "type" && cleanString(value)) payload[key] = cleanString(value);
    }

    await persistConfig(type, payload);
    res.json({ ok: true, message: "Configuration saved to .env." });
  } catch (error) {
    next(error);
  }
}

module.exports = { saveConfig };
