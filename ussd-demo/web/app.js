import { handleUssd } from "./ussd-engine.js";

const CASES_KEY = "semuge_cases_v1";
const CONFIG_KEY = "semuge_config_v1";
const TOKEN_KEY = "semuge_admin_token";
const DEMO_PHONE = "+251900000000";
const DEPARTMENTS = [
  "Unassigned",
  "Cutting",
  "Sewing",
  "Packing",
  "Quality",
  "Maintenance",
];
const STATUS_LABELS = {
  new: "New",
  acknowledged: "Acknowledged",
  in_progress: "In progress",
  resolved: "Resolved",
};

const el = (id) => document.getElementById(id);
const ui = {
  screenMeta: el("screenMeta"),
  screenText: el("screenText"),
  phoneInput: el("phoneInput"),
  dialBtn: el("dialBtn"),
  endBtn: el("endBtn"),
  sendBtn: el("sendBtn"),
  liveToggle: el("liveToggle"),
  apiBase: el("apiBase"),
  liveStatus: el("liveStatus"),
  adminPass: el("adminPass"),
  connectBtn: el("connectBtn"),
  refreshBtn: el("refreshBtn"),
  skipBtn: el("skipBtn"),
  caseRows: el("caseRows"),
  chart: el("chart"),
  recentCase: el("recentCase"),
  recentCode: el("recentCode"),
  reportAgainBtn: el("reportAgainBtn"),
};

const phone = { sessionId: null, text: "", active: false, buffer: "" };
const live = { enabled: false, base: "", token: null, cases: [], timer: null };
let lastCaseCode = null;

/* ---------- local storage helpers ---------- */

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore private-mode storage errors */
  }
}

function seedCases() {
  const now = Date.now();
  const make = (
    code,
    severity,
    status,
    department,
    hoursAgo,
    escalated,
    retaliation,
    reportCount = 1,
  ) => {
    const createdAt = new Date(now - hoursAgo * 3_600_000).toISOString();
    return {
      code,
      severity,
      status,
      department,
      escalated,
      retaliation,
      contactConsent: false,
      reportCount,
      lastReportedAt: createdAt,
      createdAt,
      updatedAt: createdAt,
      sourceSession: `seed-${code}`,
    };
  };

  return [
    make("48217730", "serious", "new", "Sewing", 6, false, false, 1),
    make("90551284", "early", "acknowledged", "Cutting", 30, false, false, 2),
    make("31776042", "emergency", "new", "Packing", 2, true, true, 3),
  ];
}

function loadCases() {
  const stored = loadJson(CASES_KEY, null);
  if (Array.isArray(stored)) return stored;
  const seeded = seedCases();
  saveJson(CASES_KEY, seeded);
  return seeded;
}

function saveCases(cases) {
  saveJson(CASES_KEY, cases);
}

function generateCode(cases) {
  let code = "";
  do {
    code = String(Math.floor(10_000_000 + Math.random() * 90_000_000));
  } while (cases.some((item) => item.code === code));
  return code;
}

/* ---------- local USSD dependencies (same engine as the server) ---------- */

function localDeps(sessionId) {
  return {
    createCase({ severity, contactConsent }) {
      const cases = loadCases();
      const existing = cases.find((item) => item.sourceSession === sessionId);
      if (existing) return existing;

      const now = new Date().toISOString();
      const record = {
        code: generateCode(cases),
        severity,
        contactConsent,
        status: "new",
        retaliation: false,
        escalated: severity === "emergency",
        department: "Unassigned",
        reportCount: 1,
        lastReportedAt: now,
        repeatSessions: [],
        createdAt: now,
        updatedAt: now,
        sourceSession: sessionId,
      };
      cases.unshift(record);
      saveCases(cases);
      return { ...record, isNew: true };
    },
    getCase(code) {
      return loadCases().find((item) => item.code === code) || null;
    },
    reportAgain(code) {
      const cases = loadCases();
      const record = cases.find((item) => item.code === code);
      if (!record) return null;

      record.repeatSessions = Array.isArray(record.repeatSessions)
        ? record.repeatSessions
        : [];
      if (record.repeatSessions.includes(sessionId)) return record;
      record.repeatSessions.push(sessionId);

      const now = new Date().toISOString();
      record.reportCount = (record.reportCount || 1) + 1;
      record.lastReportedAt = now;
      record.updatedAt = now;
      record.status = "new";
      record.escalated = true;
      saveCases(cases);
      return record;
    },
  };
}

/* ---------- phone simulator ---------- */

function setBuffer(value) {
  phone.buffer = value;
  ui.phoneInput.textContent = value || "\u00a0";
}

function renderScreen(reply) {
  const lines = String(reply).split("\n");
  const head = lines[0] || "";
  const kind = /^END\b/i.test(head) ? "END" : /^CON\b/i.test(head) ? "CON" : "INFO";
  const body =
    head.replace(/^(CON|END)\s*/i, "") +
    (lines.length > 1 ? `\n${lines.slice(1).join("\n")}` : "");

  ui.screenText.textContent = body;
  ui.screenMeta.textContent =
    kind === "END" ? "Session ended" : kind === "CON" ? "Session active" : "Ready";
  ui.screenMeta.className = `meta ${
    kind === "END" ? "ended" : kind === "CON" ? "active" : ""
  }`;

  if (kind === "END") phone.active = false;

  const match = body.match(/\b(\d{8})\b/);
  if (match) showRecentCase(match[1]);
}

function showRecentCase(code) {
  lastCaseCode = code;
  ui.recentCode.textContent = code;
  ui.recentCase.hidden = false;
}

async function callEngine(text) {
  phone.text = text;

  if (live.enabled && live.base) {
    try {
      const body = new URLSearchParams({
        sessionId: phone.sessionId || "",
        serviceCode: "*712#",
        phoneNumber: DEMO_PHONE,
        text,
      });
      const response = await fetch(`${live.base.replace(/\/$/, "")}/ussd`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "ngrok-skip-browser-warning": "true",
        },
        body,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      renderScreen(await response.text());
      refreshDashboard();
    } catch (error) {
      renderScreen(`END Backend unavailable: ${error.message}`);
    }
    return;
  }

  const result = handleUssd({ text, deps: localDeps(phone.sessionId) });
  renderScreen(result.reply);
  if (
    result.action?.type === "case_created" ||
    result.action?.type === "case_repeated"
  ) {
    refreshDashboard();
  }
}

function reportAgainShortcut() {
  if (!lastCaseCode) return;
  phone.sessionId = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  phone.text = "";
  phone.active = true;
  setBuffer("");
  // English, check/repeat, code, confirm, confirm.
  callEngine(`1*2*${lastCaseCode}*1*1`);
}

function dial() {
  phone.sessionId = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  phone.text = "";
  phone.active = true;
  setBuffer("");
  callEngine("");
}

function sendBuffer() {
  if (!phone.active) return;
  const value = phone.buffer.trim();
  if (!value) return;
  setBuffer("");
  const next = phone.text ? `${phone.text}*${value}` : value;
  callEngine(next);
}

function endSession() {
  phone.active = false;
  phone.text = "";
  phone.sessionId = null;
  setBuffer("");
  renderScreen("Session ended.");
}

/* ---------- dashboard ---------- */

function ageLabel(iso) {
  const elapsed = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(elapsed) || elapsed < 0) return "-";
  const hours = Math.floor(elapsed / 3_600_000);
  if (hours < 1) return "<1h";
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function statusSelect(record) {
  const select = document.createElement("select");
  for (const [value, label] of Object.entries(STATUS_LABELS)) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    if (value === record.status) option.selected = true;
    select.append(option);
  }
  select.addEventListener("change", () => {
    updateCase(record.code, { status: select.value });
  });
  return select;
}

function departmentSelect(record) {
  const select = document.createElement("select");
  const options = DEPARTMENTS.includes(record.department)
    ? DEPARTMENTS
    : [...DEPARTMENTS, record.department];
  for (const value of options) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    if (value === record.department) option.selected = true;
    select.append(option);
  }
  select.addEventListener("change", () => {
    updateCase(record.code, { department: select.value });
  });
  return select;
}

function renderDashboard(cases) {
  ui.caseRows.replaceChildren();

  const ordered = [...cases].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );

  if (!lastCaseCode && ordered.length > 0) {
    showRecentCase(ordered[0].code);
  }

  if (ordered.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.className = "empty";
    cell.textContent = "No cases yet. Dial *712# in the simulator to create one.";
    row.append(cell);
    ui.caseRows.append(row);
  }

  for (const record of ordered) {
    const row = document.createElement("tr");

    const code = document.createElement("td");
    code.className = "code";
    code.textContent = record.code;

    const severity = document.createElement("td");
    const severityPill = document.createElement("span");
    severityPill.className = `pill sev-${record.severity}`;
    severityPill.textContent = record.severity;
    severity.append(severityPill);

    const department = document.createElement("td");
    department.append(departmentSelect(record));

    const status = document.createElement("td");
    status.append(statusSelect(record));

    const flags = document.createElement("td");
    if ((record.reportCount || 1) > 1) {
      const badge = document.createElement("span");
      badge.className = "flag repeat";
      badge.textContent = `Reports x${record.reportCount}`;
      flags.append(badge);
    }
    if (record.escalated) {
      const badge = document.createElement("span");
      badge.className = "flag hot";
      badge.textContent = "Escalated";
      flags.append(badge);
    }
    if (record.retaliation) {
      const badge = document.createElement("span");
      badge.className = "flag warm";
      badge.textContent = "Retaliation";
      flags.append(badge);
    }
    const retaliation = document.createElement("button");
    retaliation.type = "button";
    retaliation.className = `retaliation${record.retaliation ? " on" : ""}`;
    retaliation.textContent = record.retaliation ? "Unflag" : "Flag";
    retaliation.addEventListener("click", () => {
      updateCase(record.code, { retaliation: !record.retaliation });
    });
    flags.append(retaliation);

    const age = document.createElement("td");
    age.textContent = ageLabel(record.lastReportedAt || record.createdAt);

    row.append(code, severity, department, status, flags, age);
    ui.caseRows.append(row);
  }

  renderChart(ordered);
}

function renderChart(cases) {
  ui.chart.replaceChildren();

  const counts = new Map();
  for (const record of cases) {
    const department = record.department || "Unassigned";
    counts.set(department, (counts.get(department) || 0) + 1);
  }

  if (counts.size === 0) {
    const note = document.createElement("p");
    note.className = "hint";
    note.textContent = "No reports to chart yet.";
    ui.chart.append(note);
    return;
  }

  const max = Math.max(1, ...counts.values());
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  for (const [department, count] of entries) {
    const row = document.createElement("div");
    row.className = "bar-row";

    const label = document.createElement("span");
    label.textContent = department;

    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${Math.max(4, (count / max) * 100)}%`;
    track.append(fill);

    const value = document.createElement("span");
    value.className = "bar-count";
    value.textContent = String(count);

    row.append(label, track, value);
    ui.chart.append(row);
  }
}

/* ---------- API ---------- */

async function api(path, options = {}) {
  const base = live.base.replace(/\/$/, "");
  const headers = {
    "ngrok-skip-browser-warning": "true",
    ...(options.headers || {}),
  };
  if (live.token) headers.Authorization = `Bearer ${live.token}`;

  const response = await fetch(`${base}${path}`, { ...options, headers });
  if (response.status === 401) {
    live.token = null;
    sessionStorage.removeItem(TOKEN_KEY);
    throw new Error("Login expired");
  }
  return response;
}

async function refreshDashboard() {
  if (live.enabled) {
    if (!live.base) {
      ui.liveStatus.textContent = "Set the backend URL";
      renderDashboard(live.cases);
      return;
    }
    if (!live.token) {
      ui.liveStatus.textContent = "Log in to load live cases";
      renderDashboard(live.cases);
      return;
    }
    try {
      const response = await api("/api/cases");
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      live.cases = Array.isArray(data.cases) ? data.cases : [];
      ui.liveStatus.textContent = `Live \u2022 ${live.cases.length} case(s)`;
    } catch (error) {
      ui.liveStatus.textContent = `Live error: ${error.message}`;
    }
    renderDashboard(live.cases);
    return;
  }

  ui.liveStatus.textContent = "Local demo data";
  renderDashboard(loadCases());
}

async function updateCase(code, patch) {
  if (live.enabled) {
    if (!live.token) {
      ui.liveStatus.textContent = "Log in first";
      return;
    }
    try {
      const response = await api(`/api/cases/${code}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await refreshDashboard();
    } catch (error) {
      ui.liveStatus.textContent = `Update failed: ${error.message}`;
    }
    return;
  }

  const cases = loadCases();
  const record = cases.find((item) => item.code === code);
  if (!record) return;

  if (patch.status) record.status = patch.status;
  if (patch.department) record.department = patch.department;
  if (typeof patch.retaliation === "boolean") {
    record.retaliation = patch.retaliation;
    if (patch.retaliation) record.escalated = true;
  }
  record.updatedAt = new Date().toISOString();
  saveCases(cases);
  renderDashboard(cases);
}

async function skip48h() {
  if (live.enabled) {
    if (!live.token) {
      ui.liveStatus.textContent = "Log in first";
      return;
    }
    try {
      const response = await api("/api/cases/simulate/skip-48h", {
        method: "POST",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await refreshDashboard();
    } catch (error) {
      ui.liveStatus.textContent = `Skip failed: ${error.message}`;
    }
    return;
  }

  const cases = loadCases();
  let count = 0;
  for (const record of cases) {
    if (
      record.severity === "serious" &&
      record.status === "new" &&
      !record.escalated
    ) {
      record.escalated = true;
      record.updatedAt = new Date().toISOString();
      count += 1;
    }
  }
  saveCases(cases);
  ui.liveStatus.textContent = count
    ? `${count} serious case(s) escalated`
    : "No serious unanswered cases";
  renderDashboard(cases);
}

function startPolling() {
  stopPolling();
  live.timer = setInterval(() => refreshDashboard(), 4_000);
}

function stopPolling() {
  if (live.timer) {
    clearInterval(live.timer);
    live.timer = null;
  }
}

function saveConfig() {
  saveJson(CONFIG_KEY, { live: live.enabled, base: live.base });
}

async function connectLive() {
  live.base = ui.apiBase.value.trim().replace(/\/$/, "");
  live.enabled = ui.liveToggle.checked || Boolean(live.base && ui.adminPass.value);
  ui.liveToggle.checked = live.enabled;
  saveConfig();

  if (!live.enabled) {
    stopPolling();
    await refreshDashboard();
    return;
  }
  if (!live.base) {
    ui.liveStatus.textContent = "Enter the backend URL";
    return;
  }

  const password = ui.adminPass.value;
  if (!password) {
    ui.liveStatus.textContent = "Enter the admin password";
    return;
  }

  try {
    const response = await fetch(`${live.base}/api/admin/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
      },
      body: JSON.stringify({ password }),
    });
    if (!response.ok) {
      throw new Error(response.status === 401 ? "Wrong password" : `HTTP ${response.status}`);
    }
    const data = await response.json();
    live.token = data.token;
    sessionStorage.setItem(TOKEN_KEY, data.token);
    startPolling();
    await refreshDashboard();
  } catch (error) {
    ui.liveStatus.textContent = `Connect failed: ${error.message}`;
  }
}

/* ---------- events ---------- */

document.querySelectorAll("[data-key]").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.dataset.key;
    if (key === "clear") {
      setBuffer("");
      return;
    }
    if (!phone.active) return;
    if (phone.buffer.length >= 12) return;
    setBuffer(phone.buffer + key);
  });
});

ui.dialBtn.addEventListener("click", dial);
ui.endBtn.addEventListener("click", endSession);
ui.sendBtn.addEventListener("click", sendBuffer);
ui.refreshBtn.addEventListener("click", refreshDashboard);
ui.skipBtn.addEventListener("click", skip48h);
ui.connectBtn.addEventListener("click", connectLive);
ui.reportAgainBtn.addEventListener("click", reportAgainShortcut);

ui.liveToggle.addEventListener("change", () => {
  live.enabled = ui.liveToggle.checked;
  if (!live.enabled) {
    stopPolling();
    live.token = null;
    sessionStorage.removeItem(TOKEN_KEY);
    ui.liveStatus.textContent = "Local demo data";
  } else {
    ui.liveStatus.textContent = "Enter admin password and Connect";
  }
  saveConfig();
  refreshDashboard();
});

ui.apiBase.addEventListener("change", () => {
  live.base = ui.apiBase.value.trim().replace(/\/$/, "");
  saveConfig();
});

/* ---------- start ---------- */

function init() {
  const config = loadJson(CONFIG_KEY, {});
  live.base = config.base || "";
  live.enabled = Boolean(config.live);
  ui.apiBase.value = live.base;
  ui.liveToggle.checked = live.enabled;

  const token = sessionStorage.getItem(TOKEN_KEY);
  if (live.enabled && token) {
    live.token = token;
    startPolling();
  }

  setBuffer("");
  renderScreen("Dial *712# to start");
  renderDashboard(loadCases());
  refreshDashboard();
}

init();
