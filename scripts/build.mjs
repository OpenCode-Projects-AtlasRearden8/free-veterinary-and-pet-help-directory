import { readFile, writeFile, mkdir, copyFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteDir = path.join(root, "site");
const guideSourceDir = path.join(root, "docs", "guides");
const assetsDir = path.join(root, "assets");
const dataFile = path.join(root, "docs", "data", "resources.json");
const manifestFile = path.join(guideSourceDir, "manifest.json");

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function inline(text, linkPrefix = "") {
  let value = escapeHtml(text);
  const codeTokens = [];
  value = value.replace(/`([^`]+)`/g, (_, code) => {
    const token = `\u0000CODE${codeTokens.length}\u0000`;
    codeTokens.push(`<code>${code}</code>`);
    return token;
  });
  value = value.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    let target = href.trim();
    if (!/^(https?:|mailto:|tel:|#)/i.test(target)) {
      target = target.replace(/\.md(?=($|[?#]))/i, ".html");
      if (linkPrefix && !target.startsWith("../") && !target.startsWith("/")) {
        target = linkPrefix + target;
      }
    }
    const external = /^https?:/i.test(target);
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${target}"${attrs}>${label}</a>`;
  });
  value = value.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  value = value.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  value = value.replace(/\u0000CODE(\d+)\u0000/g, (_, index) => codeTokens[Number(index)]);
  return value;
}

function isTableSeparator(line) {
  const trimmed = line.trim();
  if (!trimmed.includes("|") || !trimmed.includes("-")) return false;
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(trimmed);
}

function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((cell) => cell.trim());
}

function markdownToHtml(markdown, options = {}) {
  const linkPrefix = options.linkPrefix ?? "";
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (line.trimStart().startsWith("```")) {
      const language = line.trim().slice(3).trim();
      const code = [];
      i += 1;
      while (i < lines.length && !lines[i].trimStart().startsWith("```")) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1;
      const languageClass = language ? ` class="language-${escapeHtml(language)}"` : "";
      out.push(`<pre><code${languageClass}>${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2].trim(), linkPrefix)}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^\s*---+\s*$/.test(line)) {
      out.push("<hr>");
      i += 1;
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quote = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      out.push(`<blockquote><p>${inline(quote.join(" "), linkPrefix)}</p></blockquote>`);
      continue;
    }

    if (line.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const header = splitTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      const thead = `<thead><tr>${header.map((cell) => `<th>${inline(cell, linkPrefix)}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell, linkPrefix)}</td>`).join("")}</tr>`)
        .join("")}</tbody>`;
      out.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    const listMatch = line.match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
    if (listMatch) {
      const ordered = /^\d+\.$/.test(listMatch[1]);
      const items = [];
      while (i < lines.length) {
        const itemMatch = lines[i].match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
        if (!itemMatch) break;
        let itemText = itemMatch[2];
        const checkbox = itemText.match(/^\[([ xX])\]\s*(.*)$/);
        if (checkbox) {
          const checked = checkbox[1].toLowerCase() === "x";
          itemText = `<span class="checkbox${checked ? " checked" : ""}" aria-hidden="true"></span>${inline(checkbox[2], linkPrefix)}`;
        } else {
          itemText = inline(itemText, linkPrefix);
        }
        items.push(`<li>${itemText}</li>`);
        i += 1;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }

    const paragraph = [line.trim()];
    i += 1;
    while (i < lines.length && lines[i].trim()) {
      const next = lines[i];
      if (
        /^(#{1,6})\s+/.test(next) ||
        next.trimStart().startsWith("```") ||
        /^\s*>\s?/.test(next) ||
        /^\s*---+\s*$/.test(next) ||
        /^\s*([-*+]|\d+\.)\s+/.test(next) ||
        (next.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paragraph.push(next.trim());
      i += 1;
    }
    out.push(`<p>${inline(paragraph.join(" "), linkPrefix)}</p>`);
  }

  return out.join("\n");
}

function page({ title, description, body, depth = 0, bodyClass = "" }) {
  const rel = depth === 0 ? "" : "../".repeat(depth);
  const classAttr = bodyClass ? ` class="${bodyClass}"` : "";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | Free Pet Help Directory</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="stylesheet" href="${rel}styles.css">
</head>
<body${classAttr}>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="${rel}index.html">
        <span class="brand-mark" aria-hidden="true">+</span>
        <span>Free Pet Help Directory</span>
      </a>
      <nav aria-label="Main navigation">
        <a href="${rel}directory.html">Directory</a>
        <a href="${rel}guides.html">Guides</a>
        <a href="${rel}checklist.html">Checklist</a>
      </nav>
    </div>
  </header>
  <main id="main">
${body}
  </main>
  <footer class="site-footer">
    <div class="footer-inner">
      <p><strong>Free Pet Help Directory</strong> is a free, local-first project by Asdale Dynamics, LLC.</p>
      <p>General information only, not veterinary or legal advice. Confirm every program detail before applying. <a href="${rel}guides/link-verification.html">How links are checked</a>.</p>
      <p class="fine-print">MIT licensed. Copyright (c) 2026 Asdale Dynamics, LLC.</p>
    </div>
  </footer>
  <script src="${rel}app.js"></script>
</body>
</html>
`;
}

function categoryLabelMap(categories) {
  return new Map(categories.map((category) => [category.id, category.label]));
}

function resourceCard(resource, labels) {
  const services = resource.services.map((service) => `<li>${escapeHtml(service)}</li>`).join("");
  const steps = resource.application.map((step) => `<li>${escapeHtml(step)}</li>`).join("");
  const searchText = [
    resource.name,
    resource.region,
    resource.eligibility,
    resource.notes,
    labels.get(resource.category),
    ...resource.services,
  ]
    .join(" ")
    .toLowerCase();
  return `      <article class="resource-card" data-category="${escapeHtml(resource.category)}" data-search="${escapeHtml(searchText)}">
        <div class="card-top">
          <span class="pill">${escapeHtml(labels.get(resource.category) ?? resource.category)}</span>
          <span class="region">${escapeHtml(resource.region)}</span>
        </div>
        <h3>${escapeHtml(resource.name)}</h3>
        <p class="eligibility"><strong>Who it helps:</strong> ${escapeHtml(resource.eligibility)}</p>
        <h4>Services</h4>
        <ul>${services}</ul>
        <details>
          <summary>Application steps</summary>
          <ol>${steps}</ol>
          <p class="note">${escapeHtml(resource.notes)}</p>
        </details>
        <div class="card-foot">
          <a class="button small" href="${escapeHtml(resource.website)}" target="_blank" rel="noopener noreferrer">Visit website</a>
          <span class="reviewed">Reviewed ${escapeHtml(resource.lastReviewed)}</span>
        </div>
      </article>`;
}

function buildIndex(data, manifest) {
  const counts = new Map();
  for (const resource of data.resources) {
    counts.set(resource.category, (counts.get(resource.category) ?? 0) + 1);
  }
  const categories = data.categories
    .map(
      (category) => `        <a class="category-card" href="directory.html#${escapeHtml(category.id)}">
          <span class="count">${counts.get(category.id) ?? 0}</span>
          <h3>${escapeHtml(category.label)}</h3>
          <p>${escapeHtml(category.blurb)}</p>
        </a>`,
    )
    .join("\n");
  const body = `    <section class="hero">
      <p class="eyebrow">Free and low-cost help, organized</p>
      <h1>When the vet bill lands, start here.</h1>
      <p class="lede">A calm, printable directory of nonprofit clinics, pet food pantries, spay/neuter vouchers, vaccine events, and emergency funds for pet owners in the United States.</p>
      <div class="hero-actions">
        <a class="button" href="directory.html">Browse the directory</a>
        <a class="button secondary" href="guides/emergency-vet-bills.html">Read the emergency guide</a>
      </div>
      <p class="hero-note">No account. No ads. No personal data collected. Confirm details with each organization before you apply.</p>
    </section>

    <section class="stats" aria-label="Directory totals">
      <div><strong>${data.resources.length}</strong><span>listings</span></div>
      <div><strong>${data.categories.length}</strong><span>categories</span></div>
      <div><strong>${manifest.guides.length}</strong><span>guides</span></div>
      <div><strong>0</strong><span>accounts needed</span></div>
    </section>

    <section class="section">
      <div class="section-heading">
        <h2>Pick the help that fits today</h2>
        <p>Each listing notes eligibility, region, services, and application steps. Start with the category closest to your immediate need.</p>
      </div>
      <div class="category-grid">
${categories}
      </div>
    </section>

    <section class="section split">
      <div>
        <h2>Three steps, not thirty tabs</h2>
        <ol class="steps">
          <li><strong>Get the estimate.</strong> Ask the clinic for an itemized estimate and a payment-plan option.</li>
          <li><strong>Match the program.</strong> Use the directory to find the right kind of help for your region and situation.</li>
          <li><strong>Call and confirm.</strong> Ask about eligibility, documents, hours, and the next available appointment.</li>
        </ol>
      </div>
      <aside class="callout">
        <h3>Keep records ready</h3>
        <p>The printable checklist helps you gather vaccine dates, medications, contacts, and paperwork once, so a crisis does not turn into a scavenger hunt.</p>
        <a class="button secondary" href="checklist.html">Open the printable checklist</a>
      </aside>
    </section>

    <section class="section">
      <div class="section-heading">
        <h2>Guides written for a hard day</h2>
        <p>Plain-English walkthroughs with phone scripts, document lists, and no medical advice.</p>
      </div>
      <div class="guide-grid">
${manifest.guides
  .slice(0, 4)
  .map(
    (guide) => `        <a class="guide-card" href="guides/${escapeHtml(guide.slug)}.html">
          <span class="pill">${escapeHtml(guide.tag)}</span>
          <h3>${escapeHtml(guide.title)}</h3>
          <p>${escapeHtml(guide.description)}</p>
        </a>`,
  )
  .join("\n")}
      </div>
      <p class="center"><a class="text-link" href="guides.html">See all guides</a></p>
    </section>

    <section class="section disclaimer">
      <h2>What this directory is not</h2>
      <p>This is general information, not veterinary advice. It does not promise that any program will pay a bill or accept an application. Programs, phone numbers, and eligibility rules change. Call the organization before you travel, pay a deposit, or share documents. If your pet is in immediate danger, call your veterinarian or the nearest emergency hospital now.</p>
      <p>${escapeHtml(data.disclaimer)}</p>
    </section>`;
  return page({
    title: "Free help for pet owners facing vet bills",
    description:
      "A free directory of nonprofit clinics, pet food pantries, spay/neuter vouchers, vaccine events, and emergency funds, with a printable pet records checklist.",
    body,
  });
}

function buildDirectory(data) {
  const labels = categoryLabelMap(data.categories);
  const filters = [
    `<button class="filter active" type="button" data-filter="all" aria-pressed="true">All (${data.resources.length})</button>`,
    ...data.categories.map((category) => {
      const count = data.resources.filter((resource) => resource.category === category.id).length;
      return `<button class="filter" type="button" data-filter="${escapeHtml(category.id)}" aria-pressed="false">${escapeHtml(category.label)} (${count})</button>`;
    }),
  ].join("\n        ");
  const cards = data.resources.map((resource) => resourceCard(resource, labels)).join("\n");
  const body = `    <section class="page-intro">
      <p class="eyebrow">The directory</p>
      <h1>Free and low-cost pet help</h1>
      <p class="lede">Search by name, region, or service. Every entry includes eligibility, services, application steps, and a review date. Call before you travel.</p>
      <p class="small-note">${escapeHtml(data.disclaimer)}</p>
    </section>

    <section class="controls" aria-label="Filter the directory">
      <label class="search-label" for="resource-search">Search listings</label>
      <input id="resource-search" type="search" placeholder="Try: Indianapolis, vaccine, emergency, cat" autocomplete="off">
      <div class="filters" role="group" aria-label="Filter by category">
        ${filters}
      </div>
      <p class="result-count" id="result-count" aria-live="polite">Showing ${data.resources.length} listings</p>
    </section>

    <section class="resource-grid" id="resource-grid">
${cards}
    </section>
    <p class="empty-state" id="empty-state" hidden>No listings match that search. Try a broader term or clear the filters.</p>

    <section class="section data-note">
      <h2>Keep the list current</h2>
      <p>The source data is a plain JSON file. The <a href="guides/link-verification.html">link verification routine</a> explains how to check entries, update review dates, and rerun the offline tests. The <a href="data/resources.json">published data file</a> is available for reuse under the MIT license.</p>
    </section>`;
  return page({
    title: "Directory of free and low-cost pet help",
    description:
      "Search nonprofit clinics, pet food pantries, spay/neuter vouchers, vaccine events, and emergency funds with eligibility and application steps.",
    body,
    bodyClass: "directory-page",
  });
}

function buildGuidesIndex(manifest) {
  const cards = manifest.guides
    .map(
      (guide) => `      <a class="guide-card" href="guides/${escapeHtml(guide.slug)}.html">
        <span class="pill">${escapeHtml(guide.tag)}</span>
        <h2>${escapeHtml(guide.title)}</h2>
        <p>${escapeHtml(guide.description)}</p>
        <span class="text-link">Read the guide</span>
      </a>`,
    )
    .join("\n");
  const body = `    <section class="page-intro">
      <p class="eyebrow">Guides</p>
      <h1>Practical guides for a tight month</h1>
      <p class="lede">Warm, step-by-step help with vet bills, clinics, food, prevention, records, and keeping this directory accurate. No medical advice.</p>
    </section>
    <section class="guide-grid full">
${cards}
    </section>`;
  return page({
    title: "Guides",
    description:
      "Plain-English guides for pet owners facing vet bills, plus a printable records checklist and a link-verification routine.",
    body,
  });
}

function buildGuidePage(guide, markdown, depth, isPrintable, linkPrefix = "") {
  const bodyHtml = markdownToHtml(markdown, { linkPrefix });
  const printButton = isPrintable
    ? `      <div class="print-bar">
        <button class="button" type="button" id="print-button">Print this checklist</button>
        <span>Print or save as PDF. The layout is designed for letter-size paper.</span>
      </div>\n`
    : "";
  const body = `    <article class="guide">
${printButton}${bodyHtml}
    </article>`;
  return page({
    title: guide.title,
    description: guide.description,
    body,
    depth,
    bodyClass: isPrintable ? "printable-page" : "guide-page",
  });
}

async function main() {
  const [data, manifest] = await Promise.all([
    readFile(dataFile, "utf8").then(JSON.parse),
    readFile(manifestFile, "utf8").then(JSON.parse),
  ]);

  await rm(siteDir, { recursive: true, force: true });
  await mkdir(path.join(siteDir, "guides"), { recursive: true });
  await mkdir(path.join(siteDir, "data"), { recursive: true });

  await writeFile(path.join(siteDir, "index.html"), buildIndex(data, manifest));
  await writeFile(path.join(siteDir, "directory.html"), buildDirectory(data));
  await writeFile(path.join(siteDir, "guides.html"), buildGuidesIndex(manifest));

  for (const guide of manifest.guides) {
    const markdown = await readFile(path.join(guideSourceDir, guide.file), "utf8");
    const html = buildGuidePage(guide, markdown, 1, Boolean(guide.printable));
    await writeFile(path.join(siteDir, "guides", `${guide.slug}.html`), html);
    if (guide.printable) {
      await writeFile(path.join(siteDir, "checklist.html"), buildGuidePage(guide, markdown, 0, true, "guides/"));
    }
  }

  await copyFile(dataFile, path.join(siteDir, "data", "resources.json"));
  await copyFile(path.join(root, "LICENSE"), path.join(siteDir, "LICENSE.txt"));
  await copyFile(path.join(assetsDir, "styles.css"), path.join(siteDir, "styles.css"));
  await copyFile(path.join(assetsDir, "app.js"), path.join(siteDir, "app.js"));

  console.log(`Built ${manifest.guides.length} guide pages and ${data.resources.length} resource listings into site/.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
