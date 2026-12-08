#!/usr/bin/env node
/**
 * Standalone daily scheduler + Telegram notifier (zero AI dependency).
 * Runs fetch_tech_trends.mjs every day at 10:00 AM local time, builds
 * verified_tech_trends.xlsx, and notifies Telegram via local Apprise config.
 *
 * Usage:
 *   node daily_runner.mjs            # run as daily 10:00 AM daemon
 *   node daily_runner.mjs --run-now  # run once immediately (for systemd timer / manual test)
 */

import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FETCHER = path.join(__dirname, "fetch_tech_trends.mjs");
const LATEST_JSON = path.join(__dirname, "data", "latest", "verified_tech_trends.json");
const LATEST_XLSX = path.join(__dirname, "data", "latest", "verified_tech_trends.xlsx");
const LOG_FILE = path.join(__dirname, "cron.log");
const PID_FILE = path.join(__dirname, "runner.pid");
const APPRISE_BIN = process.env.APPRISE_BIN || "/home/work/.local/bin/apprise";
const TARGET_HOUR = Number(process.env.TRENDS_HOUR ?? 10);
const TARGET_MIN = Number(process.env.TRENDS_MINUTE ?? 0);
const RUN_ONCE = process.argv.includes("--run-now");

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  fs.appendFileSync(LOG_FILE, line);
  process.stdout.write(line);
}

function buildTelegramSummary() {
  const items = JSON.parse(fs.readFileSync(LATEST_JSON, "utf-8"));
  const cats = {};
  for (const it of items) cats[it.category] = (cats[it.category] || 0) + 1;
  const catLine = Object.entries(cats)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k}: ${v}`)
    .join(" | ");
  const order = [
    "AI & ML",
    "Computer Science & Research",
    "Hardware, Chips & Quantum",
    "Databases, Cloud & Distributed Systems",
    "Web, Languages & Dev Tools",
    "Robotics & Physical Computing",
    "Cybersecurity",
  ];
  const picked = [];
  for (const cat of order) {
    const top = items.find((it) => it.category === cat);
    if (top) picked.push(top);
  }
  const top5 = picked
    .map((it, i) => `${i + 1}. [${it.category}] ${it.title} (${it.source})`)
    .join("\n");
  const dateStamp = new Date().toISOString().slice(0, 10);
  return {
    title: `Verified Tech & AI Trends Ready (${dateStamp})`,
    body: [
      `Total Verified Trends: ${items.length}`,
      catLine,
      "",
      "Top 5 Highlights:",
      top5,
      "",
      `Excel: ${LATEST_XLSX}`,
    ].join("\n"),
  };
}

function sendTelegram(title, body, attachPath, cb) {
  const args = ["-t", title, "-b", body];
  if (attachPath && fs.existsSync(attachPath)) args.push("--attach", attachPath);
  execFile(APPRISE_BIN, args, { timeout: 60_000 }, (err, stdout, stderr) => {
    if (!err) {
      log(`Telegram notification sent (${attachPath ? "with Excel attached" : "text only"}).`);
      return cb();
    }
    if (attachPath) {
      log(`Apprise with attachment failed (${err.message}); retrying text-only...`);
      return sendTelegram(title, body, null, cb);
    }
    log(`Telegram notification failed: ${err.message} ${stderr.trim()}`);
    cb();
  });
}

function msUntilNextRun() {
  const now = new Date();
  const next = new Date(now);
  next.setHours(TARGET_HOUR, TARGET_MIN, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return { delay: next - now, next };
}

function runJob(onDone) {
  log("Starting daily verified tech trends fetch + Excel build...");
  execFile(process.execPath, [FETCHER], { cwd: __dirname, timeout: 180_000 }, (err, stdout, stderr) => {
    if (stdout.trim()) log(stdout.trim());
    if (stderr.trim()) log(`STDERR: ${stderr.trim()}`);
    if (err) {
      log(`ERROR: ${err.message}`);
      return sendTelegram("Tech Trends Daily Fetch Failed", err.message, null, onDone);
    }
    try {
      const { title, body } = buildTelegramSummary();
      sendTelegram(title, body, LATEST_XLSX, onDone);
    } catch (e) {
      log(`Summary build error: ${e.message}`);
      onDone();
    }
  });
}

function scheduleNext() {
  const { delay, next } = msUntilNextRun();
  log(`Next scheduled run: ${next.toString()} (in ${Math.round(delay / 60_000)} min)`);
  setTimeout(() => runJob(scheduleNext), delay);
}

if (RUN_ONCE) {
  runJob(() => process.exit(0));
} else {
  fs.writeFileSync(PID_FILE, `${process.pid}\n`);
  process.on("SIGTERM", () => { log("Received SIGTERM, exiting."); process.exit(0); });
  process.on("SIGINT", () => { log("Received SIGINT, exiting."); process.exit(0); });
  log(`Standalone daily_runner started (PID ${process.pid}, schedule=${String(TARGET_HOUR).padStart(2, "0")}:${String(TARGET_MIN).padStart(2, "0")} daily).`);
  scheduleNext();
}
