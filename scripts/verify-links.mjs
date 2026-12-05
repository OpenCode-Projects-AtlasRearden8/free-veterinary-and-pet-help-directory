import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataFile = path.join(root, "docs", "data", "resources.json");
const guideDir = path.join(root, "docs", "guides");
const siteDir = path.join(root, "site");

const requiredResourceFields = [
  "id",
  "name",
  "category",
  "region",
  "website",
  "services",
  "eligibility",
  "application",
  "notes",
  "lastReviewed",
];

function stripTarget(target) {
  return target.split("#")[0].split("?")[0];
}

function isLocalTarget(target) {
  if (!target) return false;
  if (/^(https?:|mailto:|tel:|data:|javascript:)/i.test(target)) return false;
  if (target.startsWith("#")) return false;
  return true;
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function collectMarkdownLinks(markdown) {
  const links = [];
  const pattern = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match;
  while ((match = pattern.exec(markdown)) !== null) {
    links.push(match[1]);
  }
  return links;
}

export function collectHtmlLinks(html) {
  const links = [];
  const pattern = /\b(?:href|src)="([^"]+)"/g;
  let match;
  while ((match = pattern.exec(html)) !== null) {
    links.push(match[1]);
  }
  return links;
}

async function pathExists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

export async function checkLocalLinks() {
  const errors = [];
  const checked = new Set();

  async function checkTarget(sourceFile, target) {
    if (!isLocalTarget(target)) return;
    const clean = stripTarget(target);
    if (!clean) return;
    const resolved = path.resolve(path.dirname(sourceFile), safeDecode(clean));
    const key = `${sourceFile} -> ${resolved}`;
    if (checked.has(key)) return;
    checked.add(key);
    if (!(await pathExists(resolved))) {
      errors.push(`${path.relative(root, sourceFile)} links to missing local file: ${target}`);
    }
  }

  const guideFiles = (await readdir(guideDir)).filter((file) => file.endsWith(".md"));
  for (const file of guideFiles) {
    const sourceFile = path.join(guideDir, file);
    const markdown = await readFile(sourceFile, "utf8");
    for (const link of collectMarkdownLinks(markdown)) {
      await checkTarget(sourceFile, link);
    }
  }

  if (await pathExists(siteDir)) {
    const entries = await readdir(siteDir, { recursive: true, withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
      const sourceFile = path.join(entry.parentPath ?? entry.path, entry.name);
      const html = await readFile(sourceFile, "utf8");
      for (const link of collectHtmlLinks(html)) {
        await checkTarget(sourceFile, link);
      }
    }
  } else {
    errors.push("site/ is missing. Run npm run build before checking local links.");
  }

  return errors;
}

export function validateResourceData(data) {
  const errors = [];
  const warnings = [];
  const categoryIds = new Set((data.categories ?? []).map((category) => category.id));
  const seenIds = new Set();
  const seenUrls = new Set();

  if (!Array.isArray(data.categories) || data.categories.length < 3) {
    errors.push("resources.json must define at least three categories.");
  }
  if (!Array.isArray(data.resources) || data.resources.length < 10) {
    errors.push("resources.json must contain at least ten resource entries.");
  }
  if (!data.disclaimer || String(data.disclaimer).length < 40) {
    errors.push("resources.json must include a plain-language disclaimer.");
  }

  for (const [index, resource] of (data.resources ?? []).entries()) {
    const label = resource.id || `entry ${index + 1}`;
    for (const field of requiredResourceFields) {
      if (!(field in resource)) {
        errors.push(`${label} is missing required field: ${field}`);
      }
    }
    if (resource.id && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(resource.id)) {
      errors.push(`${label} has an invalid id. Use lowercase words separated by hyphens.`);
    }
    if (resource.id && seenIds.has(resource.id)) {
      errors.push(`Duplicate resource id: ${resource.id}`);
    }
    if (resource.id) seenIds.add(resource.id);
    if (!categoryIds.has(resource.category)) {
      errors.push(`${label} uses unknown category: ${resource.category}`);
    }
    if (typeof resource.website !== "string" || !resource.website.startsWith("https://")) {
      errors.push(`${label} must have an https:// website.`);
    } else {
      try {
        const url = new URL(resource.website);
        if (url.protocol !== "https:") {
          errors.push(`${label} website must use https.`);
        }
      } catch {
        errors.push(`${label} has an invalid website URL.`);
      }
      if (seenUrls.has(resource.website)) {
        warnings.push(`${label} repeats a website URL also used by another entry.`);
      }
      seenUrls.add(resource.website);
    }
    if (!Array.isArray(resource.services) || resource.services.length === 0) {
      errors.push(`${label} must list at least one service.`);
    }
    if (!Array.isArray(resource.application) || resource.application.length < 2) {
      errors.push(`${label} must list at least two application steps.`);
    }
    if (typeof resource.eligibility !== "string" || resource.eligibility.length < 30) {
      errors.push(`${label} needs a specific eligibility description.`);
    }
    if (typeof resource.notes !== "string" || resource.notes.length < 20) {
      errors.push(`${label} needs a useful notes field.`);
    }
    if (typeof resource.region !== "string" || resource.region.length < 3) {
      errors.push(`${label} needs a region.`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(resource.lastReviewed ?? "")) {
      errors.push(`${label} lastReviewed must use YYYY-MM-DD.`);
    }
  }

  for (const category of data.categories ?? []) {
    if (!category.id || !category.label || !category.blurb) {
      errors.push("Every category needs an id, label, and blurb.");
      continue;
    }
    const count = (data.resources ?? []).filter((resource) => resource.category === category.id).length;
    if (count < 3) {
      warnings.push(`Category ${category.id} has only ${count} entries.`);
    }
  }

  return { errors, warnings };
}

export async function checkExternalLinks(data, options = {}) {
  const timeoutMs = options.timeoutMs ?? 8000;
  const urls = [...new Set((data.resources ?? []).map((resource) => resource.website))];
  const results = [];
  let cursor = 0;
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 5, urls.length || 1));

  async function worker() {
    while (cursor < urls.length) {
      const url = urls[cursor];
      cursor += 1;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, {
          method: "GET",
          redirect: "follow",
          signal: controller.signal,
          headers: {
            "user-agent": "FreePetHelpDirectoryLinkCheck/1.0 (+local verification routine)",
            accept: "text/html,application/xhtml+xml",
          },
        });
        if (response.body) {
          response.body.cancel().catch(() => {});
        }
        if (response.status === 403 || response.status === 429) {
          results.push({ url, status: response.status, outcome: "blocked" });
        } else if (response.status >= 400) {
          results.push({ url, status: response.status, outcome: "failed" });
        } else {
          results.push({ url, status: response.status, outcome: "ok" });
        }
      } catch (error) {
        const aborted = error && error.name === "AbortError";
        results.push({ url, status: aborted ? "timeout" : "error", outcome: "failed" });
      } finally {
        clearTimeout(timer);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results.sort((a, b) => a.url.localeCompare(b.url));
}

export async function main(argv = process.argv.slice(2)) {
  const online = argv.includes("--online");
  const data = JSON.parse(await readFile(dataFile, "utf8"));
  const { errors, warnings } = validateResourceData(data);
  const localErrors = await checkLocalLinks();
  const allErrors = [...errors, ...localErrors];

  console.log(`Checked ${data.resources.length} resource entries across ${data.categories.length} categories.`);
  for (const warning of warnings) {
    console.log(`Warning: ${warning}`);
  }
  for (const error of allErrors) {
    console.error(`Error: ${error}`);
  }

  if (online) {
    console.log("\nChecking external websites (network access required)...");
    const results = await checkExternalLinks(data);
    const summary = { ok: 0, blocked: 0, failed: 0 };
    for (const result of results) {
      summary[result.outcome] += 1;
      console.log(`${result.outcome.toUpperCase().padEnd(7)} ${String(result.status).padEnd(7)} ${result.url}`);
    }
    console.log(`\nOnline summary: ${summary.ok} ok, ${summary.blocked} blocked, ${summary.failed} failed.`);
    console.log("Blocked and failed results need a manual browser check; some sites reject automated requests.");
  }

  if (allErrors.length > 0) {
    console.error(`\nLink check failed with ${allErrors.length} error(s).`);
    return 1;
  }

  console.log("\nLink check passed: local links, data shape, and generated pages are consistent.");
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => {
    process.exitCode = code;
  });
}
