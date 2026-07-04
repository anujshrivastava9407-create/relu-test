const fs = require("fs/promises");
const path = require("path");
const { getRuntimeConfig } = require("./configService");

async function testDiscordConnection() {
  const config = await getRuntimeConfig();
  ensureDiscordConfig(config);
  const response = await fetch(`https://discord.com/api/v10/channels/${cleanChannelId(config.discordChannelId)}`, {
    headers: { Authorization: authorizationHeader(config.discordBotToken) }
  });

  if (!response.ok) {
    throw discordError(response.status);
  }

  const channel = await response.json();
  return { ok: true, message: `Connected to #${channel.name || config.discordChannelId}` };
}

async function sendReportToDiscord({ companyName, companyWebsite, generatedAt, pdfPath }) {
  const config = await getRuntimeConfig();
  ensureDiscordConfig(config);
  if (!pdfPath) {
    const error = new Error("PDF path is missing.");
    error.status = 400;
    throw error;
  }

  const file = await fs.readFile(pdfPath);
  const form = new FormData();
  const message = [
    "Company Research Report Generated Successfully",
    "",
    "Applicant Details",
    config.applicantName ? `Applicant Name: ${config.applicantName}` : "Applicant Name: Unavailable",
    config.applicantEmail ? `Applicant Email: ${config.applicantEmail}` : "Applicant Email: Unavailable",
    "",
    "Research Details",
    `Company: ${companyName || "Company"}`,
    `Company Website: ${companyWebsite || "Unavailable"}`,
    `Generated: ${new Date(generatedAt || Date.now()).toLocaleString()}`,
    "Status: Completed"
  ].filter(Boolean).join("\n");

  form.append("payload_json", JSON.stringify({ content: message }));
  form.append("files[0]", new Blob([file], { type: "application/pdf" }), path.basename(pdfPath));

  const response = await fetch(`https://discord.com/api/v10/channels/${cleanChannelId(config.discordChannelId)}/messages`, {
    method: "POST",
    headers: { Authorization: authorizationHeader(config.discordBotToken) },
    body: form
  });

  if (!response.ok) {
    throw discordError(response.status, await response.text());
  }

  const payload = await response.json();
  return { ok: true, messageId: payload.id, channelId: cleanChannelId(config.discordChannelId) };
}

function ensureDiscordConfig(config) {
  if (!authorizationHeader(config.discordBotToken).replace(/^Bot\s+/i, "") || !cleanChannelId(config.discordChannelId)) {
    const error = new Error("Discord bot token or channel ID is missing.");
    error.status = 400;
    throw error;
  }
}

function authorizationHeader(token) {
  return `Bot ${String(token || "").replace(/^Bot\s+/i, "").trim()}`;
}

function cleanChannelId(channelId) {
  return String(channelId || "").trim();
}

function discordError(status, detail = "") {
  const messages = {
    400: "Discord rejected the upload request. Check channel ID and file payload.",
    401: "Invalid Discord bot token.",
    403: "Discord bot does not have permission. Grant View Channel, Send Messages, and Attach Files.",
    404: "Discord channel not found. Check the channel ID and make sure the bot is in that server.",
    429: "Discord rate limit reached. Try again after a short wait."
  };
  const error = new Error(messages[status] || `Discord request failed.${detail ? ` ${detail}` : ""}`);
  error.status = status === 401 ? 401 : 502;
  return error;
}

module.exports = { sendReportToDiscord, testDiscordConnection };
