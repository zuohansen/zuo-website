This folder holds the "does it still look right" check. It opens the real pages in Chrome, takes a picture of each
one, compares it with a saved picture (the **baseline**), and runs an accessibility checker (axe) on the page. If a
page looks different, or axe finds a problem, the run fails.

## What it covers

| Pages | Sizes and colours |
|---|---|
| Home, /vendors (with one made-up job), /vendors with an invite link, /vendors/sign-in, /owners, /tenants, /reference | 1280 pixels wide in light colours, and 390 pixels wide (a phone) in dark colours |

That is 14 pictures. The list is at the top of `run.mjs`.

The vendors page always shows the same made-up job ("Gutter repair" in Exampleville, with three fixed days). The
real list of times starts from tomorrow, so it would change every day and every picture would differ. The script
swaps in the fixed job; nothing is written to any database. Outside web addresses (analytics, outside fonts) are
blocked, so the pictures never depend on them.

## Run it

You need Google Chrome installed (the usual place on a Mac) and the packages installed (`npm install`).

```
npm run test:visual
```

It builds the site first if there is no `build/client` folder, starts the site on port 8903 with
`wrangler dev --local --var ENVIRONMENT:staging`, goes through the 14 views, and stops the site again. If the site
changed since the last build, run `npm run build` first, because it shows the last build, not your code.

Options: `VISUAL_PORT=8910` uses another port. `CHROME_PATH=/path/to/chrome` uses another Chrome.

It is not part of `npm test`: it needs Chrome and a local server, and it takes about a minute.

## Read a failure

Each view prints `ok` or `FAIL`, then the reason underneath.

- **`picture: N pixels differ ...`**: the page looks different from its baseline. Open the three files in
  `test/visual/output/`: `NAME.diff.png` shows the changed spots in red, `NAME.actual.png` is how the page looks now,
  and the baseline is `test/visual/baselines/NAME.png`. A small allowance is built in (0.2% of the picture) for
  tiny font-edge differences.
- **`picture: page size changed ...`**: the page got taller or shorter, so it cannot be laid over the baseline.
  Compare `NAME.actual.png` with the baseline by eye.
- **`picture: no baseline yet`**: a new page or view was added. Run the update command below.
- **`accessibility (serious): color-contrast: ...`**: axe found a problem. The line says what is wrong, how many
  places, and the first few places (as page selectors). Fix the page. This one is not fixed by updating baselines.

`test/visual/output/` is emptied at the start of every run and is not saved to git.

## Update the baselines

When a change to how the pages look is on purpose, look at the new pictures, then save them as the new baselines:

```
npm run test:visual -- --update
```

Then add the changed files in `test/visual/baselines/` to your commit. The update never hides an accessibility
problem: those still fail.

## The other check: hand-typed sizes and colours

`npm run check:design` (also run by `npm test`, as `test/design-check.test.js`) fails when a page file types a size
or colour by hand, such as `p-[13px]` or `bg-[#123456]`, instead of using a name from `app/app.css`. Deliberate
exceptions are in `scripts/design-allowlist.json`, each with a reason. An entry that no longer matches anything also
fails, so the list cannot go out of date.
