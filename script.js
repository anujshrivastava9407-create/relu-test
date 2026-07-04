const qs = (selector, parent = document) => parent.querySelector(selector);
const qsa = (selector, parent = document) => [...parent.querySelectorAll(selector)];

const workflowSteps = [
  "Resolving official website",
  "Crawling important pages",
  "Searching public sources",
  "Analyzing with OpenRouter",
  "Generating PDF",
  "Sending to Discord",
  "Completed"
];

const appState = {
  currentReport: null,
  settings: {
    theme: "dark",
    animations: true,
    autoDownload: false
  }
};

const Storage = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

const NotificationManager = {
  show(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    qs("#toastStack").appendChild(toast);
    setTimeout(() => toast.remove(), 4600);
  }
};

const APIService = {
  async request(path, options = {}) {
    let response;
    try {
      response = await fetch(path, {
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        ...options
      });
    } catch {
      throw new Error("Backend server is not running. Start with npm start and open http://localhost:3000.");
    }

    if (!response.ok) {
      let message = "Request failed";
      try {
        const error = await response.json();
        message = error.error || error.message || message;
      } catch {
        message = response.statusText || message;
      }
      throw new Error(message);
    }

    const contentType = response.headers.get("content-type") || "";
    return contentType.includes("application/json") ? response.json() : response.blob();
  },
  research(query, options) {
    return this.request("/api/research", {
      method: "POST",
      body: JSON.stringify({ query, options })
    });
  },
  saveConfig(payload) {
    return this.request("/api/config", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  testDiscord() {
    return this.request("/api/send-discord/test", {
      method: "POST",
      body: JSON.stringify({})
    });
  }
};

const ThemeManager = {
  init() {
    appState.settings = { ...appState.settings, ...Storage.get("companyintel.settings", {}) };
    const form = qs("#settingsForm");
    form.theme.value = appState.settings.theme;
    form.animations.checked = appState.settings.animations;
    form.autoDownload.checked = appState.settings.autoDownload;
    this.apply();
  },
  apply() {
    const systemLight = window.matchMedia("(prefers-color-scheme: light)").matches;
    document.body.classList.toggle("light", appState.settings.theme === "light" || (appState.settings.theme === "system" && systemLight));
    document.body.classList.toggle("no-animations", !appState.settings.animations);
  }
};

const LoadingManager = {
  init() {
    qs("#steps").innerHTML = workflowSteps.map((step) => `<div class="step">${step}</div>`).join("");
  },
  setStep(index) {
    const percent = Math.round(((index + 1) / workflowSteps.length) * 100);
    qs("#progressCard").classList.remove("hidden");
    qs("#progressTitle").textContent = workflowSteps[index];
    qs("#progressPercent").textContent = `${percent}%`;
    qs("#progressBar").style.width = `${percent}%`;
    qsa(".step").forEach((step, stepIndex) => {
      step.classList.toggle("active", stepIndex === index);
      step.classList.toggle("done", stepIndex < index);
    });
  },
  async simulateUntil(index) {
    for (let i = 0; i <= index; i += 1) {
      this.setStep(i);
      await wait(220);
    }
  }
};

const ChatManager = {
  init() {
    qs("#researchForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const query = qs("#companyInput").value.trim();
      if (!query) {
        NotificationManager.show("Enter a company name or website URL.", "error");
        return;
      }
      qs("#companyInput").value = "";
      await this.run(query);
    });

    qs("#exampleChips").addEventListener("click", (event) => {
      if (event.target.tagName === "BUTTON") {
        this.run(event.target.textContent.trim());
      }
    });
  },
  async run(query) {
    addMessage("user", query);
    addMessage("assistant", "Research started. I will resolve the official website, crawl key pages, search public sources, then generate the report.");
    try {
      qs("#downloadJsonBtn").disabled = true;
      await LoadingManager.simulateUntil(2);
      LoadingManager.setStep(3);
      const response = await APIService.research(query, {});
      LoadingManager.setStep(6);
      appState.currentReport = response;
      renderReportMessage(response);
      qs("#downloadJsonBtn").disabled = false;
      if (appState.settings.autoDownload && response.pdfUrl) downloadFile(response.pdfUrl);
      if (response.discord?.ok) {
        NotificationManager.show("Company report generated and sent to Discord.", "success");
      } else if (response.discord?.error) {
        NotificationManager.show(`PDF generated, but Discord failed: ${response.discord.error}`, "error");
      } else {
        NotificationManager.show("Company report generated.", "success");
      }
    } catch (error) {
      addMessage("assistant", `Research failed: ${error.message}`);
      NotificationManager.show(error.message, "error");
    }
  }
};

function renderReportMessage(response) {
  const company = response.company || {};
  const report = response.report || {};
  const competitors = normalizeList(report.competitors || company.competitors);
  const products = normalizeList(report.productsServices || company.productsServices);
  const painPoints = normalizeList(report.painPoints);
  const discordStatus = response.discord?.ok
    ? "Sent to Discord"
    : response.discord?.error
      ? `Discord failed: ${response.discord.error}`
      : "Discord status unavailable";

  const html = `
    <div class="report-card">
      <div class="report-head">
        <div class="company-token">${escapeHtml((company.companyName || "CI").slice(0, 2).toUpperCase())}</div>
        <div>
          <h2>${escapeHtml(company.companyName || report.companyName || "Company")}</h2>
          <a href="${escapeAttr(company.website || "")}" target="_blank" rel="noreferrer">${escapeHtml(company.website || "Website unavailable")}</a>
        </div>
      </div>

      <div class="info-grid">
        <div><span>Phone</span><strong>${escapeHtml(company.phoneNumber || report.phoneNumber || "Unavailable")}</strong></div>
        <div><span>Address</span><strong>${escapeHtml(company.address || report.address || "Unavailable")}</strong></div>
        <div><span>PDF</span><strong>${response.pdfUrl ? "Generated" : "Unavailable"}</strong></div>
        <div><span>Discord</span><strong>${escapeHtml(discordStatus)}</strong></div>
      </div>

      ${sectionHtml("Company Summary", report.companySummary || company.description)}
      ${listSectionHtml("Products / Services", products)}
      ${listSectionHtml("AI-generated Pain Points", painPoints)}
      ${competitorHtml(competitors)}

      <div class="button-row">
        ${response.pdfUrl ? `<button class="research-button" data-download="${response.pdfUrl}">Download PDF</button>` : ""}
        <button class="ghost-button" id="copyReportBtn">Copy Report</button>
      </div>
    </div>
  `;

  addMessage("assistant", html, true);
  const last = qs(".message:last-child");
  qsa("[data-download]", last).forEach((button) => {
    button.addEventListener("click", () => downloadFile(button.dataset.download));
  });
  qs("#copyReportBtn", last)?.addEventListener("click", async () => {
    await navigator.clipboard.writeText(JSON.stringify(response, null, 2));
    NotificationManager.show("Report copied.", "success");
  });
}

function addMessage(role, content, isHtml = false) {
  const item = document.createElement("article");
  item.className = `message ${role}-message`;
  item.innerHTML = `
    <div class="avatar">${role === "user" ? "You" : "AI"}</div>
    <div class="bubble">${isHtml ? content : `<p>${escapeHtml(content)}</p>`}</div>
  `;
  qs("#chatWindow").appendChild(item);
  item.scrollIntoView({ behavior: "smooth", block: "end" });
}

function sectionHtml(title, content) {
  return `
    <section class="report-section">
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(asText(content || "Unavailable"))}</p>
    </section>
  `;
}

function listSectionHtml(title, items) {
  return `
    <section class="report-section">
      <h3>${escapeHtml(title)}</h3>
      <ul>${items.length ? items.map((item) => `<li>${escapeHtml(asText(item))}</li>`).join("") : "<li>Unavailable</li>"}</ul>
    </section>
  `;
}

function competitorHtml(items) {
  return `
    <section class="report-section">
      <h3>Competitor Suggestions</h3>
      <div class="competitor-grid">
        ${items.length ? items.map((item) => `
          <div class="competitor-card">
            <strong>${escapeHtml(item.companyName || item.name || asText(item))}</strong>
            ${item.website ? `<a href="${escapeAttr(item.website)}" target="_blank" rel="noreferrer">${escapeHtml(item.website)}</a>` : "<span>Website unavailable</span>"}
          </div>
        `).join("") : "<p>Unavailable</p>"}
      </div>
    </section>
  `;
}

function wireNavigation() {
  qsa(".nav-item").forEach((button) => button.addEventListener("click", () => showPanel(button.dataset.panel)));
  qs("#newChatBtn").addEventListener("click", () => {
    showPanel("chatPanel");
    qs("#chatWindow").innerHTML = "";
    addMessage("assistant", "What company should I research? Enter a company name or website URL.");
    qs("#companyInput").focus();
  });
  qs("#menuBtn").addEventListener("click", () => qs(".sidebar").classList.toggle("open"));
}

function showPanel(id) {
  qsa(".panel").forEach((panel) => panel.classList.toggle("active", panel.id === id));
  qsa(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.panel === id));
  qs(".sidebar").classList.remove("open");
}

function wireForms() {
  qs("#apiConfigForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    try {
      await APIService.saveConfig({ type: "api", ...data });
      NotificationManager.show("API configuration saved to .env.", "success");
    } catch (error) {
      NotificationManager.show(error.message, "error");
    }
  });

  qs("#discordConfigForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target));
    try {
      await APIService.saveConfig({ type: "discord", ...data });
      NotificationManager.show("Discord configuration saved to .env.", "success");
    } catch (error) {
      NotificationManager.show(error.message, "error");
    }
  });

  qs("#testDiscordBtn").addEventListener("click", async () => {
    try {
      const response = await APIService.testDiscord();
      qs("#discordStatus").textContent = response.message;
      NotificationManager.show("Discord connection verified.", "success");
    } catch (error) {
      qs("#discordStatus").textContent = error.message;
      NotificationManager.show(error.message, "error");
    }
  });

  qs("#settingsForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    appState.settings = {
      theme: form.theme.value,
      animations: form.animations.checked,
      autoDownload: form.autoDownload.checked
    };
    Storage.set("companyintel.settings", appState.settings);
    ThemeManager.apply();
    NotificationManager.show("Preferences saved.", "success");
  });
}

function wireDownloads() {
  qs("#downloadJsonBtn").addEventListener("click", () => {
    if (!appState.currentReport) return;
    const blob = new Blob([JSON.stringify(appState.currentReport, null, 2)], { type: "application/json" });
    downloadBlob(blob, `${safeFileName(appState.currentReport.company?.companyName || "company")}-research.json`);
  });
}

function downloadFile(url) {
  const link = document.createElement("a");
  link.href = url;
  link.download = "";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function normalizeList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "string") return value.split(/\n|;/).map((item) => item.trim()).filter(Boolean);
  return [value];
}

function asText(value) {
  if (Array.isArray(value)) return value.map(asText).join(", ");
  if (typeof value === "object" && value) {
    return Object.entries(value).map(([key, item]) => `${titleCase(key)}: ${asText(item)}`).join("; ");
  }
  return String(value || "");
}

function titleCase(value) {
  return String(value).replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase());
}

function safeFileName(value) {
  return String(value).replace(/[^a-z0-9]/gi, "_").toLowerCase();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}

function escapeAttr(value) {
  return escapeHtml(value || "#");
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

document.addEventListener("DOMContentLoaded", () => {
  ThemeManager.init();
  LoadingManager.init();
  wireNavigation();
  wireForms();
  wireDownloads();
  ChatManager.init();
});
