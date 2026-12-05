# Free Pet Help Directory

A free, local-first directory and guide set for pet owners facing veterinary bills. It brings together nonprofit clinics, pet food pantries, spay/neuter vouchers, vaccine events, and emergency funds in plain English, with eligibility, region, services, and application steps for every listing.

Built and maintained by **Asdale Dynamics, LLC**. General information only, not veterinary or legal advice.

## Why this exists

A large vet bill is a financial emergency, and the help that exists is scattered across national funds, local shelters, food banks, and volunteer-run pantries. This project gives a worried owner one calm starting point: a searchable directory, a printable records checklist, and step-by-step guides that explain what to ask and what to bring.

Every listing includes:

- Who it helps and where it operates.
- Services and application steps.
- A review date and a reminder to confirm details.
- A real website link, with no account or personal data required to browse.

## What is inside

- `site/` - generated static HTML site with a searchable directory, guides, and printable checklist.
- `assets/` - source styles and browser JavaScript copied into the built site.
- `docs/data/resources.json` - the source data for every directory listing.
- `docs/guides/` - Markdown source for the guides.
- `scripts/build.mjs` - zero-dependency build that turns Markdown and JSON into static HTML.
- `scripts/verify-links.mjs` - offline link and data checks, plus an optional online website check.
- `test/` - offline automated tests using Node's built-in test runner.
- `LICENSE` - MIT license.

Start with the [emergency vet bill guide](docs/guides/emergency-vet-bills.md), browse the [low-cost clinic guide](docs/guides/low-cost-clinics.md), or print the [pet records checklist](docs/guides/pet-records-checklist.md).

## Usage

Requires Node.js 20 or newer. No dependency install is needed.

```bash
# Run the full offline test suite (builds the site first)
npm test

# Rebuild the static site from the JSON data and Markdown guides
npm run build

# Check local links and validate every directory entry (offline)
npm run verify:links

# Optional: also request each external website (needs internet)
npm run verify:links -- --online

# Serve the site locally, then open http://localhost:8080
python3 -m http.server 8080 --directory site
```

You can also open `site/index.html` directly in a browser after running `npm run build`. The search and filters work without a server. The local server is recommended if your browser restricts local file links.

### Update a listing

1. Edit `docs/data/resources.json`.
2. Set `lastReviewed` to today's date in `YYYY-MM-DD` format.
3. Run `npm test`.
4. Run `npm run build` if you want to inspect the site.
5. Follow the [link verification routine](docs/guides/link-verification.md) before publishing.

### Add a guide

1. Add a Markdown file to `docs/guides/`.
2. Add it to `docs/guides/manifest.json`.
3. Keep local links relative to the guide, such as `[clinic guide](low-cost-clinics.md)`.
4. Run `npm test`.

## Quality checks

`npm test` runs offline and checks that:

- The site builds from source.
- Every local link in the Markdown guides and generated HTML points to a real file.
- Every resource entry has the required fields, a unique id, a valid category, and an `https://` website.
- The guides total more than 3,000 words across at least three substantive documents.
- The printable checklist and static pages exist.
- No unfinished development markers or placeholder text remains in published content.

The online check is deliberately separate because network access is not required for the project to pass. See [docs/guides/link-verification.md](docs/guides/link-verification.md) for the manual review schedule.

## Privacy and safety

This site has no accounts, analytics, cookies, or forms. It does not collect personal data. The only external requests are the links you choose to open. Do not put personal information, case numbers, or private documents into the repository or the public directory.

This project does not give medical advice. If a pet is in immediate danger, call a veterinarian or the nearest emergency hospital. Program details change, so confirm eligibility, hours, and costs directly with each organization.

## Contributing

Corrections and current program information are welcome. Keep entries factual, include a real `https://` link, and add a `lastReviewed` date. Do not invent programs, phone numbers, or eligibility rules. Run `npm test` before opening a change.

## License

MIT License. See [LICENSE](LICENSE).

Copyright (c) 2026 Asdale Dynamics, LLC.
