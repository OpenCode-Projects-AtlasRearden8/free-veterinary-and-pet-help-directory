import test, { before } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkLocalLinks,
  collectHtmlLinks,
  collectMarkdownLinks,
  validateResourceData,
} from "../scripts/verify-links.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => readFile(path.join(root, relative), "utf8");

function wordCount(markdown) {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|~-]/g, " ");
  return (text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length;
}

before(async () => {
  execFileSync(process.execPath, ["scripts/build.mjs"], { cwd: root, stdio: "pipe" });
});

test("idea.md records a specific BUILD decision", async () => {
  const idea = (await read("idea.md")).trim();
  const labels = ["Problem:", "Who:", "Today:", "Alternatives:", "Why this wins:", "VERDICT:"];
  for (const label of labels) {
    const line = idea.split("\n").find((entry) => entry.startsWith(label));
    assert.ok(line, `idea.md is missing ${label}`);
    if (label === "VERDICT:") {
      assert.match(line, /^VERDICT: (BUILD|REJECT .+)$/);
    } else {
      assert.ok(line.slice(label.length).trim().length > 15, `${label} needs specific detail`);
    }
  }
  assert.equal(idea.split("\n").at(-1), "VERDICT: BUILD");
});

test("required project files exist", async () => {
  const required = [
    "README.md",
    "LICENSE",
    "STATUS.md",
    "package.json",
    "docs/data/resources.json",
    "docs/guides/manifest.json",
    "site/index.html",
    "site/directory.html",
    "site/guides.html",
    "site/checklist.html",
    "site/styles.css",
    "site/app.js",
    "scripts/build.mjs",
    "scripts/verify-links.mjs",
  ];
  for (const file of required) {
    const info = await stat(path.join(root, file));
    assert.ok(info.isFile(), `${file} should be a file`);
  }
});

test("LICENSE uses the required MIT copyright line", async () => {
  const license = await read("LICENSE");
  assert.match(license, /^MIT License/);
  assert.ok(license.includes("Copyright (c) 2026 Asdale Dynamics, LLC"));
  assert.ok(license.includes("Permission is hereby granted, free of charge"));
});

test("README has a Usage section with copy-paste commands and credits the LLC", async () => {
  const readme = await read("README.md");
  assert.ok(readme.includes("## Usage"));
  assert.ok(readme.includes("Asdale Dynamics, LLC"));
  const usage = readme.match(/## Usage[\s\S]*?```bash\n([\s\S]*?)```/);
  assert.ok(usage, "README Usage section needs a bash code block");
  assert.ok(usage[1].includes("npm test"));
  assert.ok(usage[1].includes("npm run build"));
  assert.ok(usage[1].includes("npm run verify:links"));
  assert.ok(usage[1].includes("python3 -m http.server"));
});

test("there are at least three substantive guides and 3000+ words", async () => {
  const manifest = JSON.parse(await read("docs/guides/manifest.json"));
  assert.ok(manifest.guides.length >= 3);
  let total = 0;
  for (const guide of manifest.guides) {
    const markdown = await read(path.join("docs/guides", guide.file));
    const words = wordCount(markdown);
    assert.ok(words >= 250, `${guide.file} is too thin at ${words} words`);
    total += words;
  }
  assert.ok(total >= 3000, `guides total only ${total} words`);
});

test("no unfinished markers appear in published content", async () => {
  const forbidden = [
    /lorem ipsum/i,
    /\[insert/i,
    /coming soon/i,
    /under construction/i,
    /placeholder content/i,
    /<!--\s*todo/i,
    /\bTODO:/,
    /\bFIXME:/,
  ];
  const files = ["README.md", "idea.md", "docs/data/resources.json", "docs/guides/manifest.json"];
  for (const file of await readdir(path.join(root, "docs/guides"))) {
    if (file.endsWith(".md")) files.push(path.join("docs/guides", file));
  }
  for (const file of await readdir(path.join(root, "site"), { recursive: true })) {
    if (file.endsWith(".html") || file.endsWith(".css") || file.endsWith(".js")) {
      files.push(path.join("site", file));
    }
  }
  for (const file of files) {
    const content = await read(file);
    for (const pattern of forbidden) {
      assert.doesNotMatch(content, pattern, `${file} contains unfinished marker ${pattern}`);
    }
  }
});

test("resource data has complete, unique, valid entries", async () => {
  const data = JSON.parse(await read("docs/data/resources.json"));
  const { errors } = validateResourceData(data);
  assert.deepEqual(errors, []);
  assert.ok(data.resources.length >= 20);
  assert.equal(data.categories.length, 5);
  const expected = [
    "emergency-funds",
    "nonprofit-clinics",
    "pet-food-pantries",
    "spay-neuter",
    "vaccine-events",
  ];
  assert.deepEqual(data.categories.map((category) => category.id).sort(), expected.sort());
  for (const category of expected) {
    assert.ok(
      data.resources.filter((resource) => resource.category === category).length >= 3,
      `${category} needs at least three entries`,
    );
  }
  for (const resource of data.resources) {
    assert.ok(resource.website.startsWith("https://"));
    assert.match(resource.lastReviewed, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(resource.application.length >= 2);
    assert.ok(resource.services.length >= 1);
  }
});

test("all local Markdown and HTML links resolve", async () => {
  const errors = await checkLocalLinks();
  assert.deepEqual(errors, []);
});

test("link helpers ignore external URLs and collect local ones", () => {
  const markdown = "[Guide](clinic.md) and [site](https://example.org) and [top](#here)";
  assert.deepEqual(collectMarkdownLinks(markdown), ["clinic.md", "https://example.org", "#here"]);
  const html = '<a href="directory.html">x</a><script src="app.js"></script><a href="https://x.test">y</a>';
  assert.deepEqual(collectHtmlLinks(html), ["directory.html", "app.js", "https://x.test"]);
});

test("validateResourceData catches bad entries", () => {
  const bad = {
    disclaimer: "This is a long enough disclaimer for the test fixture to pass.",
    categories: [{ id: "emergency-funds", label: "Emergency", blurb: "Help" }],
    resources: [
      {
        id: "Bad Id",
        name: "Test",
        category: "missing",
        region: "",
        website: "http://example.org",
        services: [],
        eligibility: "short",
        application: [],
        notes: "",
        lastReviewed: "today",
      },
    ],
  };
  const { errors } = validateResourceData(bad);
  assert.ok(errors.length >= 8);
  assert.ok(errors.some((error) => error.includes("invalid id")));
  assert.ok(errors.some((error) => error.includes("unknown category")));
  assert.ok(errors.some((error) => error.includes("https://")));
});

test("generated directory includes every resource and works without a server", async () => {
  const data = JSON.parse(await read("docs/data/resources.json"));
  const html = await read("site/directory.html");
  for (const resource of data.resources) {
    assert.ok(html.includes(resource.name), `directory is missing ${resource.name}`);
  }
  assert.ok(html.includes('id="resource-search"'));
  assert.ok(html.includes('data-category="emergency-funds"'));
  assert.ok(html.includes("data/resources.json"));
});

test("generated guide pages rewrite Markdown links to HTML", async () => {
  const html = await read("site/guides/emergency-vet-bills.html");
  assert.ok(html.includes('href="low-cost-clinics.html"'));
  assert.ok(!html.includes('href="low-cost-clinics.md"'));
  assert.ok(html.includes("Related guides"));
});

test("printable checklist is generated with print controls and styles", async () => {
  const checklist = await read("site/checklist.html");
  assert.ok(checklist.includes('id="print-button"'));
  assert.ok(checklist.includes("Printable Pet Records Checklist"));
  assert.ok(checklist.includes('class="checkbox"'));
  const css = await read("site/styles.css");
  assert.ok(css.includes("@media print"));
  assert.ok(css.includes(".print-bar"));
});

test("site index links to the directory, guides, and checklist", async () => {
  const html = await read("site/index.html");
  assert.ok(html.includes('href="directory.html"'));
  assert.ok(html.includes('href="guides.html"'));
  assert.ok(html.includes('href="checklist.html"'));
  assert.ok(html.includes("Asdale Dynamics, LLC"));
  assert.ok(html.includes("not veterinary"));
});
