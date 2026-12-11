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
