# Prospect Horizon Properties website

The website for Prospect Horizon Properties (formerly Zuo Property Management), a no-fee property managers for landlords tired of paying a manager who does nothing, then takes their time on repairs

Live site: https://prospecthorizon.properties

## How it is built

The pages are written in React (TypeScript, React Router, React Aria Components and Tailwind CSS) in `app/`.
`npm run build` turns every page into plain HTML ahead of time, in `build/client/`, together with its scripts and
styles in `build/client/assets/`. Cloudflare serves those files, and `worker/index.js` runs before every request.

- `app/routes/home.tsx` is the home page (`/`): one scrolling page with the owners' contact form.
- `app/routes/vendors.tsx` (`/vendors`) lets vendors pick an open job and send the 2-hour windows when they could
  come on site for an estimate.
- `app/routes/vendor-sign-in.tsx` (`/vendors/sign-in`) and `app/routes/vendor-account.tsx` (`/vendors/account`) are
  the vendor accounts. Vendors sign in with a one-time link emailed to them, with no password, and upload their
  estimates on their vendor page. Files are stored in Cloudflare R2.
- `/vendors/continue` and `/visits/confirm` are built the same way; the Worker checks the link first, then serves the
  built page with its data.
- `/owners`, `/tenants` and `/account/action` are the tenant portal's sign-in pages (`worker/portal.js`).
- `app/components/` holds the parts the pages share (header, footer, buttons, form fields), and `app/app.css` the
  colours and fonts.

`worker/index.js` receives the forms. It saves each answer in the database first, then emails it (see
`wrangler.jsonc` and `schema.sql`). Jobs live only in the database. A job's street address is shown only to vendors
who open that job's invite link. Old page addresses (such as `/vendor-sign-in`) send visitors to the new ones.

`legacy-index.html` is the page the old GitHub Pages copy shows: it only sends visitors to the real site.

## Commands

- `npm run build`: build the pages into `build/client/`.
- `npm test`: build, then run the tests (Vitest in the Workers runtime, with made-up data only).
- `npm run typecheck`: check the TypeScript.
- `npm run preview`: build, then serve the site locally with Wrangler.

Every push to `main` deploys the site to Cloudflare. This repository is published from another repository, so changes made here directly will be overwritten.
