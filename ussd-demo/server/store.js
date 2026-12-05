import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import { generateCode } from "./codes.js";
import { STATUSES } from "../web/ussd-engine.js";

const state = {
  cases: [],
  smsSeen: [],
};

let filePath = null;

const SLA_MS = 48 * 60 * 60 * 1000;

function publicView(record) {
  return {
    code: record.code,
    severity: record.severity,
    status: record.status,
    retaliation: record.retaliation,
    escalated: record.escalated,
    department: record.department,
    contactConsent: record.contactConsent,
    reportCount: record.reportCount || 1,
    lastReportedAt: record.lastReportedAt || record.createdAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export const store = {
  init() {
    filePath = path.resolve(process.cwd(), config.dataFile);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });

    if (fs.existsSync(filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
        state.cases = Array.isArray(parsed.cases) ? parsed.cases : [];
        state.smsSeen = Array.isArray(parsed.smsSeen) ? parsed.smsSeen : [];
      } catch (error) {
        console.error("[store] could not read data file:", error.message);
      }
    }

    this.applySla();
  },

  all() {
    return state.cases;
  },

  publicAll() {
    return state.cases.map(publicView);
  },

  publicOne(code) {
    const record = this.get(code);
    return record ? publicView(record) : null;
  },

  get(code) {
    return state.cases.find((record) => record.code === code) || null;
  },

  create({ severity, contactConsent, phoneHmac, sourceSession }) {
    // Idempotent per USSD session so Africa's Talking retries cannot create duplicates.
    if (sourceSession) {
      const existing = state.cases.find(
        (record) => record.sourceSession === sourceSession,
      );
      if (existing) return existing;
    }

    let code = generateCode();
    while (state.cases.some((record) => record.code === code)) {
      code = generateCode();
    }

    const now = new Date().toISOString();
    const record = {
      code,
      severity: severity || "early",
      contactConsent: Boolean(contactConsent),
      // Only retain a keyed hash, and only when she consented to contact.
      phoneHmac: contactConsent ? phoneHmac || null : null,
      status: "new",
      retaliation: false,
      escalated: severity === "emergency",
      department: "Unassigned",
      reportCount: 1,
      lastReportedAt: now,
      // Kept for repeat idempotency, never exposed by the API.
      repeatSessions: [],
      createdAt: now,
      updatedAt: now,
      // Kept for idempotency, never exposed by the API.
      sourceSession: sourceSession || null,
    };

    state.cases.unshift(record);
    this.save();
    // isNew distinguishes a real creation from an idempotent retry.
    return { ...record, isNew: true };
  },

  update(code, patch = {}) {
    const record = this.get(code);
    if (!record) return null;

    if (patch.status && STATUSES.includes(patch.status)) {
      record.status = patch.status;
    }
    if (typeof patch.department === "string") {
      record.department = patch.department.slice(0, 40);
    }
    if (typeof patch.retaliation === "boolean") {
      record.retaliation = patch.retaliation;
      if (patch.retaliation) record.escalated = true;
    }
    if (typeof patch.escalated === "boolean") {
      record.escalated = patch.escalated;
    }

    record.updatedAt = new Date().toISOString();
    this.save();
    return record;
  },

  // A repeated incident reopens and escalates the same case.
  reportAgain(code, phoneHmac, sourceSession) {
    const record = this.get(code);
    if (!record) return null;

    // If she consented, only the same phone may add a repeat.
    if (record.phoneHmac && record.phoneHmac !== phoneHmac) return null;

    record.repeatSessions = Array.isArray(record.repeatSessions)
      ? record.repeatSessions
      : [];

    // Idempotent per session so Africa's Talking retries do not double-count.
    if (sourceSession && record.repeatSessions.includes(sourceSession)) {
      return record;
    }
    if (sourceSession) {
      record.repeatSessions.push(sourceSession);
      if (record.repeatSessions.length > 50) {
        record.repeatSessions = record.repeatSessions.slice(-50);
      }
    }

    const now = new Date().toISOString();
    record.reportCount = (record.reportCount || 1) + 1;
    record.lastReportedAt = now;
    record.updatedAt = now;
    record.status = "new";
    record.escalated = true;
    this.save();
    return record;
  },

  // Escalate serious cases that nobody answered within 48 hours.
  applySla(nowMs = Date.now()) {
    let changed = false;
    for (const record of state.cases) {
      const unanswered = record.status === "new";
      if (
        record.severity === "serious" &&
        unanswered &&
        !record.escalated &&
        nowMs - new Date(record.createdAt).getTime() >= SLA_MS
      ) {
        record.escalated = true;
        record.updatedAt = new Date(nowMs).toISOString();
        changed = true;
      }
    }
    if (changed) this.save();
    return changed;
  },

  // Demo-only helper for the "Skip 48 hours" button.
  skip48h() {
    let count = 0;
    const now = new Date().toISOString();
    for (const record of state.cases) {
      if (
        record.severity === "serious" &&
        record.status === "new" &&
        !record.escalated
      ) {
        record.escalated = true;
        record.updatedAt = now;
        count += 1;
      }
    }
    if (count > 0) this.save();
    return count;
  },

  markSmsSeen(id) {
    if (!id) return true;
    if (state.smsSeen.includes(id)) return false;
    state.smsSeen.push(id);
    if (state.smsSeen.length > 500) {
      state.smsSeen = state.smsSeen.slice(-500);
    }
    this.save();
    return true;
  },

  save() {
    if (!filePath) this.init();
    const temporary = `${filePath}.tmp`;
    fs.writeFileSync(
      temporary,
      JSON.stringify({ cases: state.cases, smsSeen: state.smsSeen }, null, 2),
    );
    fs.renameSync(temporary, filePath);
  },
};
