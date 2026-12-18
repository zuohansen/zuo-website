-- The database table that keeps every lead from the contact form.
-- Create it once with: npx wrangler d1 execute zuo-leads --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS leads (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  first_name TEXT    NOT NULL,
  last_name  TEXT    NOT NULL,
  street     TEXT    NOT NULL,
  unit       TEXT,
  city       TEXT    NOT NULL,
  state      TEXT    NOT NULL,
  zip        TEXT    NOT NULL,
  email      TEXT    NOT NULL,
  phone      TEXT    NOT NULL,
  units      TEXT,
  notes      TEXT,
  emailed    INTEGER NOT NULL DEFAULT 0
);

-- The vendors page (/vendors). Run this file again on both databases to add these tables; IF NOT EXISTS keeps
-- the tables that are already there.

-- Jobs that vendors can answer. The street and access notes are shown only to vendors who open the job's invite
-- link (/vendors?job=<slug>&k=<invite_key>). Close a job with: UPDATE jobs SET status = 'closed' WHERE slug = '...'
CREATE TABLE IF NOT EXISTS jobs (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  slug         TEXT    NOT NULL UNIQUE,
  title        TEXT    NOT NULL,
  trade        TEXT    NOT NULL,
  street       TEXT    NOT NULL,
  city         TEXT    NOT NULL,
  state        TEXT    NOT NULL,
  zip          TEXT    NOT NULL,
  access_notes TEXT,
  -- What the vendor should include with the estimate; sent in the visit confirmation. Added 2026-12-14; on an
  -- existing database: ALTER TABLE jobs ADD COLUMN estimate_request TEXT;
  estimate_request TEXT,
  timezone     TEXT    NOT NULL DEFAULT 'America/New_York',
  days_ahead   INTEGER NOT NULL DEFAULT 14,
  block_hours  INTEGER NOT NULL DEFAULT 2,
  status       TEXT    NOT NULL DEFAULT 'open',
  invite_key   TEXT    NOT NULL,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Times the tenants can let a vendor in, from the property manager. Arrival windows inside one are marked "Best".
CREATE TABLE IF NOT EXISTS job_windows (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id    INTEGER NOT NULL REFERENCES jobs(id),
  start_utc TEXT    NOT NULL,
  end_utc   TEXT    NOT NULL
);

-- Each vendor's answer to a job, and the arrival windows they picked.
CREATE TABLE IF NOT EXISTS vendor_responses (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  job_id        INTEGER NOT NULL REFERENCES jobs(id),
  business_name TEXT    NOT NULL,
  contact_name  TEXT    NOT NULL,
  phone         TEXT    NOT NULL,
  email         TEXT    NOT NULL,
  source        TEXT,
  notes         TEXT,
  emailed       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS vendor_slots (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  response_id       INTEGER NOT NULL REFERENCES vendor_responses(id),
  start_utc         TEXT    NOT NULL,
  end_utc           TEXT    NOT NULL,
  calendar_event_id TEXT
);

-- Vendor accounts (2026-12-11). Vendors sign in with a link emailed to them; there are no passwords. A vendor is
-- one email address (stored in lower case), and sees the jobs whose answers carry that address. Links and
-- sessions keep only the SHA-256 hash of their random value.
CREATE TABLE IF NOT EXISTS vendors (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  email           TEXT    NOT NULL UNIQUE,
  business_name   TEXT    NOT NULL,
  contact_name    TEXT    NOT NULL,
  phone           TEXT    NOT NULL,
  created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  last_sign_in_at TEXT
);

CREATE TABLE IF NOT EXISTS vendor_links (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id  INTEGER NOT NULL REFERENCES vendors(id),
  token_hash TEXT    NOT NULL UNIQUE,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expires_at TEXT    NOT NULL,
  used_at    TEXT
);

CREATE TABLE IF NOT EXISTS vendor_sessions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id  INTEGER NOT NULL REFERENCES vendors(id),
  token_hash TEXT    NOT NULL UNIQUE,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expires_at TEXT    NOT NULL
);

-- One row per uploaded file. The file itself is in the ESTIMATES storage (R2) at r2_key. download_hash is the hash
-- of the private link emailed to Hansen; it is empty until the upload is finished.
CREATE TABLE IF NOT EXISTS estimates (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id     INTEGER NOT NULL REFERENCES vendors(id),
  job_id        INTEGER NOT NULL REFERENCES jobs(id),
  r2_key        TEXT    NOT NULL,
  file_name     TEXT    NOT NULL,
  content_type  TEXT    NOT NULL,
  size          INTEGER NOT NULL,
  total         TEXT,
  note          TEXT,
  download_hash TEXT    NOT NULL DEFAULT '',
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Visit confirmations (2026-12-11). Hansen's email for each vendor answer carries a private "Confirm a visit" link
-- (only its hash is kept here). Confirming saves one visit per answer and emails the vendor the time, the address
-- and their sign-in link. Uploads open once a vendor's visit for the job is confirmed.
CREATE TABLE IF NOT EXISTS visit_links (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  response_id INTEGER NOT NULL REFERENCES vendor_responses(id),
  token_hash  TEXT    NOT NULL UNIQUE,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expires_at  TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS visits (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  response_id  INTEGER NOT NULL UNIQUE REFERENCES vendor_responses(id),
  job_id       INTEGER NOT NULL REFERENCES jobs(id),
  start_utc    TEXT    NOT NULL,
  end_utc      TEXT    NOT NULL,
  confirmed_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Tenant portal, milestone 1 (board card #6, 2026-12-14). People sign in with Firebase Authentication on our own
-- pages; the Worker checks Firebase's signed pass and keeps its own session. Sessions and emailed links keep only
-- the SHA-256 hash of their random value.

-- Landlords, added by hand by email in lower case. There's no public owner sign-up:
--   npx wrangler d1 execute zuo-leads-staging --remote --command "INSERT INTO owners (email, first_name) VALUES ('<email>', '<first name>')"
CREATE TABLE IF NOT EXISTS owners (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT    NOT NULL UNIQUE,
  first_name TEXT    NOT NULL DEFAULT '',
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- One row per Firebase user who has signed in. owner_id is set once the user's email is shown to be a seeded owner's.
CREATE TABLE IF NOT EXISTS accounts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  firebase_uid    TEXT    NOT NULL UNIQUE,
  email           TEXT    NOT NULL,
  owner_id        INTEGER REFERENCES owners(id),
  created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  last_sign_in_at TEXT
);
CREATE INDEX IF NOT EXISTS accounts_email ON accounts (email);

CREATE TABLE IF NOT EXISTS portal_sessions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  token_hash TEXT    NOT NULL UNIQUE,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expires_at TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS portal_sessions_account ON portal_sessions (account_id, created_at);

-- Links we email. purpose 'password' is "set your password"; invites come in milestone 2. Using a link shows the
-- person reads that inbox.
CREATE TABLE IF NOT EXISTS portal_links (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  purpose    TEXT    NOT NULL,
  email      TEXT    NOT NULL,
  token_hash TEXT    NOT NULL UNIQUE,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expires_at TEXT    NOT NULL,
  used_at    TEXT
);
CREATE INDEX IF NOT EXISTS portal_links_email ON portal_links (email, purpose, created_at);

-- Tenant portal, milestone 2 (board card #9, 2026-12-15): the owner adds a lease (a PDF) first, attaches a property,
-- then invites tenants onto the lease (Hansen, 2026-12-14). Addresses, names, emails and amounts live only here,
-- never in the public code. Money is in cents.

-- country 'CA' or 'US' sets the currency (CAD or USD) and the bank debit (PAD or ACH, milestone 3). timezone comes
-- from the province or state, for counting months.
CREATE TABLE IF NOT EXISTS properties (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id    INTEGER NOT NULL REFERENCES owners(id),
  unit_label  TEXT    NOT NULL DEFAULT '',
  street      TEXT    NOT NULL,
  city        TEXT    NOT NULL,
  region      TEXT    NOT NULL,
  postal_code TEXT    NOT NULL,
  country     TEXT    NOT NULL CHECK (country IN ('CA', 'US')),
  currency    TEXT    NOT NULL CHECK (currency IN ('CAD', 'USD')),
  timezone    TEXT    NOT NULL,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS properties_owner ON properties (owner_id);

-- property_id is empty while the lease is a draft. end_date is empty for a month-to-month lease. Dates are
-- YYYY-MM-DD. Rent is due on the 1st.
CREATE TABLE IF NOT EXISTS leases (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id         INTEGER NOT NULL REFERENCES owners(id),
  property_id      INTEGER REFERENCES properties(id),
  start_date       TEXT    NOT NULL,
  end_date         TEXT,
  total_rent_cents INTEGER NOT NULL,
  -- How the tenants owe the rent (Hansen, 2026-12-18): 1 = every tenant owes the whole rent (joint tenancy),
  -- 0 = each tenant owes only their share. Added to existing databases with:
  -- ALTER TABLE leases ADD COLUMN joint INTEGER NOT NULL DEFAULT 0 CHECK (joint IN (0, 1))
  joint            INTEGER NOT NULL DEFAULT 0 CHECK (joint IN (0, 1)),
  created_at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS leases_owner ON leases (owner_id);
CREATE INDEX IF NOT EXISTS leases_property ON leases (property_id);

-- Every uploaded PDF of a lease. The newest version is the current one; earlier ones are kept. The file is in the
-- LEASES storage (R2) at r2_key.
CREATE TABLE IF NOT EXISTS lease_files (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  lease_id   INTEGER NOT NULL REFERENCES leases(id),
  version    INTEGER NOT NULL,
  r2_key     TEXT    NOT NULL,
  file_name  TEXT    NOT NULL,
  size       INTEGER NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  UNIQUE (lease_id, version)
);

-- What Claude read from a lease PDF when the owner chose it (Hansen, 2026-12-18): the dates, total rent, address and
-- tenants' names, as JSON, offered for the owner to check. It joins its lease when the owner adds the lease. A
-- reading that never joins a lease is deleted after a day. The rows also count each owner's readings per hour.
CREATE TABLE IF NOT EXISTS lease_reads (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id   INTEGER NOT NULL REFERENCES owners(id),
  lease_id   INTEGER REFERENCES leases(id),
  found_json TEXT,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- A tenant on a lease, with their own monthly share. status: 'invited', 'active' (accepted, account_id set) or
-- 'cancelled'. One row per email per lease; inviting the same email again replaces the old link.
CREATE TABLE IF NOT EXISTS tenants (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  lease_id   INTEGER NOT NULL REFERENCES leases(id),
  account_id INTEGER REFERENCES accounts(id),
  first_name TEXT    NOT NULL,
  last_name  TEXT    NOT NULL,
  email      TEXT    NOT NULL,
  rent_cents INTEGER NOT NULL,
  status     TEXT    NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'active', 'cancelled')),
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  joined_at  TEXT,
  UNIQUE (lease_id, email)
);
CREATE INDEX IF NOT EXISTS tenants_account ON tenants (account_id);

-- Invite links (7 days). Only the hash of the link's code is kept.
CREATE TABLE IF NOT EXISTS tenant_invites (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id    INTEGER NOT NULL REFERENCES tenants(id),
  token_hash   TEXT    NOT NULL UNIQUE,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expires_at   TEXT    NOT NULL,
  used_at      TEXT,
  cancelled_at TEXT
);
CREATE INDEX IF NOT EXISTS tenant_invites_tenant ON tenant_invites (tenant_id);
