# STATUS

## What was built

A free, local-first directory and guide set for pet owners facing veterinary bills, published as Markdown sources plus a generated static HTML site.

- 24 resource listings across 5 categories: emergency funds, nonprofit clinics, pet food pantries, spay/neuter vouchers, and vaccine events.
- Every listing includes region, services, eligibility, application steps, notes, website, and a review date.
- 6 Markdown guides totaling more than 3,000 words: emergency vet bills, low-cost clinics, pet food pantries, spay/neuter and vaccine events, a printable pet records checklist, and a link-verification routine.
- Static site with a searchable/filterable directory, guide pages, and a printable checklist page.
- Zero-dependency Node build script that converts Markdown and JSON into HTML.
- Offline link and data verifier plus an optional online website checker.
- Offline automated tests using Node's built-in test runner.
- MIT license with the required Asdale Dynamics, LLC copyright line.

## How to run it

Requires Node.js 20 or newer. No dependency install is needed.

```bash
npm test
npm run build
npm run verify:links
npm run verify:links -- --online
python3 -m http.server 8080 --directory site
```

Then open `http://localhost:8080`. You can also open `site/index.html` directly after building.

## Verification results

- `npm run build` passes and reports 6 guide pages and 24 resource listings.
- `npm run verify:links` passes: local Markdown and HTML links resolve, resource data is complete, categories are valid, and every website uses HTTPS.
- `npm test` passes all 14 offline tests with Node 20.19.2. The tests cover the idea gate, required files, license, README usage, guide word count, unfinished markers, resource data, local links, HTML generation, link rewriting, the printable checklist, and site navigation.
- The optional online check was run once: 18 websites returned a healthy status, `https://petcolove.org/` returned 403 to the automated checker, and 0 websites failed. The 403 is likely bot protection and should be checked in a normal browser.
- The site was rebuilt successfully after the final data edits. A local HTTP smoke test served the home page, directory, guides index, checklist, two guide pages, the data file, CSS, and JavaScript with HTTP 200 responses.

## Known gaps

- Programs and eligibility rules change. The review dates in the data file reflect the build date, not a live phone confirmation for every organization.
- The directory focuses on the United States, with a few Central Indiana examples. It is not a complete local directory for every county.
- There is no Spanish-language edition, no postal-mail option, and no live chat.
- The online link checker can report false failures when a site blocks automated requests. Treat those as manual-review items.
- No payment, application, or personal-data features exist by design. The site is static and collects nothing.
- Some national organizations share a main website across multiple programs, so the data checker emits duplicate-URL warnings. Those are warnings, not failures.

## Safety notes

This project provides general information, not veterinary or legal advice. It does not guarantee that any program will pay a bill or accept an application. Owners should call the organization before traveling, paying a deposit, or sharing documents. If a pet is in immediate danger, call a veterinarian or the nearest emergency hospital.

No secrets, API keys, analytics, cookies, or personal data are included. There are no GitHub Actions workflows.
