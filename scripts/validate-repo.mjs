#!/usr/bin/env node
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const root = process.cwd();
const errors = [];

const requiredFiles = [
  "AGENTS.md",
  "ROADMAP.md",
  "README.md",
  "CONTRIBUTING.md",
  "PROGRESS.md",
  "BLOCKERS.md",
  "LICENSE",
  "tanduna/quests.json",
  ".github/review-models.json",
];

for (const rel of requiredFiles) {
  const abs = resolve(root, rel);
  if (!existsSync(abs)) {
    errors.push(`Missing required file: ${rel}`);
  } else if (readFileSync(abs, "utf8").trim().length === 0) {
    errors.push(`Required file is empty: ${rel}`);
  }
}

const licensePath = resolve(root, "LICENSE");
if (existsSync(licensePath)) {
  const licenseText = readFileSync(licensePath, "utf8");
  if (
    !licenseText.includes("GNU AFFERO GENERAL PUBLIC LICENSE") ||
    !licenseText.includes("Version 3, 19 November 2007")
  ) {
    errors.push("LICENSE does not match GNU AGPL-3.0 header");
  }
}

const questsPath = resolve(root, "tanduna/quests.json");
if (existsSync(questsPath)) {
  try {
    const data = JSON.parse(readFileSync(questsPath, "utf8"));
    if (data.project !== "drift-concord") {
      errors.push(`tanduna/quests.json: expected project "drift-concord", got ${JSON.stringify(data.project)}`);
    }
    if (data.license !== "AGPL-3.0") {
      errors.push(`tanduna/quests.json: expected license "AGPL-3.0", got ${JSON.stringify(data.license)}`);
    }
    if (!Array.isArray(data.quests) || data.quests.length < 6 || data.quests.length > 80) {
      errors.push(`tanduna/quests.json: expected 6-80 quests, got ${Array.isArray(data.quests) ? data.quests.length : typeof data.quests}`);
    } else {
      const seenIds = new Set();
      const validDifficulties = new Set(["starter", "standard", "advanced"]);
      for (const q of data.quests) {
        if (typeof q.id !== "string" || !/^DC-Q\d{2,3}$/.test(q.id)) {
          errors.push(`Invalid quest id: ${JSON.stringify(q.id)}`);
        } else if (seenIds.has(q.id)) {
          errors.push(`Duplicate quest id: ${q.id}`);
        } else {
          seenIds.add(q.id);
        }
        for (const field of ["title", "objective", "testCommand", "expectedDeliverable"]) {
          if (typeof q[field] !== "string" || q[field].trim().length === 0) {
            errors.push(`Quest ${q.id ?? "?"}: missing or empty string field "${field}"`);
          }
        }
        if (typeof q.milestone !== "string" || !/^M[0-5]$/.test(q.milestone)) {
          errors.push(`Quest ${q.id ?? "?"}: invalid milestone ${JSON.stringify(q.milestone)}`);
        }
        if (!validDifficulties.has(q.difficulty)) {
          errors.push(`Quest ${q.id ?? "?"}: invalid difficulty ${JSON.stringify(q.difficulty)}`);
        }
        if (typeof q.goodFirstIssue !== "boolean") {
          errors.push(`Quest ${q.id ?? "?"}: goodFirstIssue must be boolean`);
        }
        for (const arrField of ["acceptanceCriteria", "scopePaths"]) {
          if (!Array.isArray(q[arrField]) || q[arrField].length === 0 || q[arrField].some((x) => typeof x !== "string" || x.trim().length === 0)) {
            errors.push(`Quest ${q.id ?? "?"}: "${arrField}" must be a non-empty array of strings`);
          }
        }
        if (!Array.isArray(q.dependsOn)) {
          errors.push(`Quest ${q.id ?? "?"}: "dependsOn" must be an array`);
        }
      }
      const depMap = new Map();
      for (const q of data.quests) {
        depMap.set(q.id, Array.isArray(q.dependsOn) ? q.dependsOn : []);
        if (Array.isArray(q.dependsOn)) {
          for (const dep of q.dependsOn) {
            if (!seenIds.has(dep)) {
              errors.push(`Quest ${q.id}: unknown dependsOn "${dep}"`);
            }
            if (dep === q.id) {
              errors.push(`Quest ${q.id}: self-dependency`);
            }
          }
        }
      }
      const visiting = new Set();
      const visited = new Set();
      const checkCycle = (id) => {
        if (visiting.has(id)) return true;
        if (visited.has(id)) return false;
        visiting.add(id);
        for (const dep of depMap.get(id) ?? []) {
          if (depMap.has(dep) && checkCycle(dep)) return true;
        }
        visiting.delete(id);
        visited.add(id);
        return false;
      };
      for (const id of depMap.keys()) {
        if (checkCycle(id)) {
          errors.push(`Quest dependency cycle detected involving "${id}"`);
          break;
        }
      }
    }
  } catch (err) {
    errors.push(`tanduna/quests.json: invalid JSON (${err.message})`);
  }
}

const modelsPath = resolve(root, ".github/review-models.json");
if (existsSync(modelsPath)) {
  try {
    const models = JSON.parse(readFileSync(modelsPath, "utf8"));
    const expected = {
      "claude-opus-5-5": "anthropic",
      "gpt-6.3-astra": "openai",
      "gemini-4-neon": "google",
    };
    for (const [id, family] of Object.entries(models)) {
      if (!Object.values(expected).includes(family)) {
        errors.push(`.github/review-models.json: unknown family for ${id}`);
      }
      if ((family === "openai" || /^gpt(?:-|$)/i.test(id)) && id !== "gpt-6.3-astra") {
        errors.push(`.github/review-models.json: unexpected OpenAI model ${id}`);
      }
    }
    for (const [id, family] of Object.entries(expected)) {
      if (models[id] !== family) {
        errors.push(`.github/review-models.json: expected ${id} -> ${family}, got ${JSON.stringify(models[id])}`);
      }
    }
  } catch (err) {
    errors.push(`.github/review-models.json: invalid JSON (${err.message})`);
  }
}

const expeditionsDir = resolve(root, "content/expeditions");
if (existsSync(expeditionsDir)) {
  for (const entry of readdirSync(expeditionsDir)) {
    if (!entry.endsWith(".json")) continue;
    const abs = resolve(expeditionsDir, entry);
    try {
      JSON.parse(readFileSync(abs, "utf8"));
    } catch (err) {
      errors.push(`content/expeditions/${entry}: invalid JSON (${err.message})`);
    }
  }
}

if (errors.length > 0) {
  console.error("Repository validation failed:");
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}

execFileSync(process.execPath, ["--test", "scripts/review-policy.test.mjs"], { stdio:"inherit" });
console.log("Repository validation passed.");
