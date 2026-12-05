# Link Verification Routine

A directory is only useful if the links work and the details are still true. This routine keeps the freebies directory honest without pretending that a script can replace a phone call. It has two layers: an offline structural check that runs with the automated tests, and an optional online check that visits external websites.

## What the routine checks

The offline check verifies that:

- Every local link in the Markdown guides points to a file that exists.
- Every local link and asset in the generated HTML site points to a file that exists.
- Every resource entry has an id, name, category, region, website, services, eligibility, application steps, notes, and a review date.
- Every resource category in the data file matches a category definition.
- Every website starts with `https://`.
- Resource ids are unique.
- The printable checklist and guide pages were generated.
- No unfinished development markers or placeholder text remain in the published content.

The online check is separate because it needs network access. It sends a request to each external website and reports the status. Some sites block automated requests even when they work in a browser, so a failed online check is a prompt to look manually, not proof that the link is dead.

## Run the checks

From the project root, run:

```bash
npm test
```

This builds the static site and runs the offline test suite. It does not need the internet. If it fails, read the first failure carefully; the tests name the file or entry that needs attention.

To run the structural link check by itself:

```bash
npm run verify:links
```

To add the online website check:

```bash
npm run verify:links -- --online
```

The online check uses a short timeout and follows redirects. It reports each URL as OK, redirected, blocked, or failed. Treat blocked and failed results as manual-review items.

## The manual part

A script cannot tell you whether a clinic still accepts a voucher, whether a pantry moved, or whether a fund paused applications. Once a month, or before publishing a new version, spot-check a sample of entries by phone or by reading the organization's current page. Use this sequence:

1. Open the organization's website.
2. Confirm the program still exists and is accepting inquiries.
3. Check the region and eligibility language.
4. Confirm the application steps and any required documents.
5. Call the main phone number if the website is unclear.
6. Update the entry's `lastReviewed` date.
7. If the program has closed, remove the entry or replace it with a current alternative.
8. Run `npm test` again after any data change.

Keep notes in a simple log. A spreadsheet is fine, but a Markdown note also works:

| Date | Entry | Result | Action |
| --- | --- | --- | --- |
| 2026-12-04 | RedRover Relief | Site loads; program page current | No change |
| 2026-12-04 | Local pantry example | Phone disconnected | Find replacement |

Do not record personal data, case numbers, or private contact information in the log. The directory is public.

## How to add a resource

Open `docs/data/resources.json` and add an object to the `resources` array. Copy the shape of an existing entry and fill every field:

- `id`: a short lowercase slug, unique across the file.
- `name`: the public name of the organization or program.
- `category`: one of the category ids in the same file.
- `region`: the service area, such as "United States" or "Indianapolis, Indiana."
- `website`: an `https://` link to the program page or main site.
- `services`: an array of plain-English services.
- `eligibility`: who can apply, with a reminder to confirm details.
- `application`: an ordered array of practical steps.
- `notes`: limits, caveats, or what the program does not do.
- `lastReviewed`: the date you checked it, in `YYYY-MM-DD` format.

Use a real organization and a real link. Do not invent a program, a phone number, or an eligibility rule. If you are unsure, leave the entry out and note the gap in `STATUS.md` rather than publishing a guess. The [emergency guide](emergency-vet-bills.md) explains how owners use these fields, and the [clinic guide](low-cost-clinics.md) shows the phone questions that make an entry useful.

## How to add a guide

Add a Markdown file to `docs/guides/`, then add it to the guide manifest used by the build script. The build converts headings, paragraphs, lists, links, blockquotes, code fences, and simple tables into static HTML. Keep local links relative to the guide file. For example, link to another guide with `[clinic guide](low-cost-clinics.md)`; the build rewrites that to the generated `.html` page.

Every guide should:

- Start with one level-one heading.
- Explain who the guide is for and what it does not do.
- Include practical steps, not vague encouragement.
- Avoid medical advice and tell readers to consult a veterinarian.
- Link to at least two related guides or the data file.
- End with a short related-guides section.

After adding a guide, run `npm run build` and `npm test`. The tests count the guides and words, so a thin page will fail the quality gate.

## What to do when a link breaks

If an external site is down, first try the organization's main page or a search for the exact program name. If the program has moved, update the URL. If it has closed, replace it with a comparable program and note the change in `STATUS.md`. If you cannot find a replacement, remove the entry. A shorter, accurate directory is better than a long list of dead ends.

If a local link breaks, the build or test will tell you which file is missing. Fix the path or regenerate the site. Do not edit generated HTML by hand; edit the Markdown or the build template and rebuild.

## A realistic schedule

- **Every change:** run `npm test`.
- **Monthly:** check five to ten entries, prioritizing emergency funds and local examples.
- **Quarterly:** run the online check and review every category for gaps.
- **Before publishing:** run the full offline test suite, the online check, and a manual spot-check of the top emergency entries.

The goal is not perfect freshness. The goal is that a worried owner can trust the next step. A dated entry with a clear "confirm before applying" note is more honest than a silent dead link.

## Related guides

- [Emergency vet bills: a calm starting point](emergency-vet-bills.md)
- [Finding a low-cost or nonprofit veterinary clinic](low-cost-clinics.md)
- [Pet food pantries and supply help](pet-food-pantries.md)
- [Spay/neuter vouchers and vaccine events](spay-neuter-vaccines.md)
- [Printable pet records checklist](pet-records-checklist.md)

The data file is [docs/data/resources.json](../data/resources.json). The build script is `scripts/build.mjs`, and the link checker is `scripts/verify-links.mjs`.
