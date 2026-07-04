const fs = require("fs/promises");
const path = require("path");

const envPath = path.join(__dirname, "..", "..", ".env");

const envKeyMap = {
  openRouterApiKey: "OPENROUTER_API_KEY",
  serperApiKey: "SERPER_API_KEY",
  aiModel: "OPENROUTER_MODEL",
  discordBotToken: "DISCORD_BOT_TOKEN",
  discordChannelId: "DISCORD_CHANNEL_ID",
  applicantName: "APPLICANT_NAME",
  applicantEmail: "APPLICANT_EMAIL"
};

async function saveConfig(type, payload) {
  const allowedKeys = type === "api"
    ? ["openRouterApiKey", "serperApiKey", "aiModel"]
    : ["discordBotToken", "discordChannelId", "applicantName", "applicantEmail"];

  const updates = {};
  for (const key of allowedKeys) {
    if (payload[key]) updates[envKeyMap[key]] = payload[key];
  }

  await writeEnv(updates);
  Object.assign(process.env, updates);
}

async function getRuntimeConfig() {
  return {
    openRouterApiKey: process.env.OPENROUTER_API_KEY,
    serperApiKey: process.env.SERPER_API_KEY,
    aiModel: process.env.OPENROUTER_MODEL || "nvidia/nemotron-3-ultra-550b-a55b:free",
    discordBotToken: process.env.DISCORD_BOT_TOKEN,
    discordChannelId: process.env.DISCORD_CHANNEL_ID,
    applicantName: process.env.APPLICANT_NAME,
    applicantEmail: process.env.APPLICANT_EMAIL
  };
}

async function writeEnv(updates) {
  const existing = await readEnvFile();
  const parsed = parseEnv(existing);
  const next = { ...parsed, ...updates };
  const orderedKeys = [
    "PORT",
    "APP_BASE_URL",
    "OPENROUTER_API_KEY",
    "SERPER_API_KEY",
    "OPENROUTER_MODEL",
    "DISCORD_BOT_TOKEN",
    "DISCORD_CHANNEL_ID",
    "APPLICANT_NAME",
    "APPLICANT_EMAIL"
  ];

  const keys = [...orderedKeys, ...Object.keys(next).filter((key) => !orderedKeys.includes(key))];
  const content = keys
    .filter((key) => next[key] !== undefined)
    .map((key) => `${key}=${formatEnvValue(next[key])}`)
    .join("\n");

  await fs.writeFile(envPath, `${content}\n`);
}

async function readEnvFile() {
  try {
    return await fs.readFile(envPath, "utf8");
  } catch {
    return [
      "PORT=3000",
      "APP_BASE_URL=http://localhost:3000",
      "OPENROUTER_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free"
    ].join("\n");
  }
}

function parseEnv(content) {
  const parsed = {};
  content.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const index = trimmed.indexOf("=");
    if (index === -1) return;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();
    parsed[key] = unquote(value);
  });
  return parsed;
}

function unquote(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function formatEnvValue(value) {
  const text = String(value);
  if (!text || /[\s#"'=]/.test(text)) {
    return JSON.stringify(text);
  }
  return text;
}

module.exports = { saveConfig, getRuntimeConfig };
