# Prospect Horizon Properties website

The website for Prospect Horizon Properties (formerly Zuo Property Management), a no-fee property managers for landlords tired of paying a manager who does nothing, then takes their time on repairs

Live site: https://prospecthorizon.properties

The site has two pages, and neither needs a build step:

- `index.html` is the home page: one scrolling page with the owners' contact form.
- `vendors.html`, served at `/vendors`, lets vendors pick an open job and send the 2-hour windows when they could
  come on site for an estimate.
- `vendor-sign-in.html` (`/vendors/sign-in`) and `vendor-account.html` (`/vendors/account`) are the vendor accounts.
  Vendors sign in with a one-time link emailed to them, with no password, and upload their estimates on their
  vendor page. Files are stored in Cloudflare R2.

All pages share `site.css`. Cloudflare serves the files, and `worker/index.js` receives both forms. It saves each
answer in the database first, then emails it (see `wrangler.jsonc` and `schema.sql`). Jobs live only in the database.
A job's street address is shown only to vendors who open that job's invite link.

Every push to `main` deploys the site to Cloudflare. This repository is published from another repository, so changes made here directly will be overwritten.
