CREATE TABLE scan_customers (
  family_id text PRIMARY KEY,
  customer_id text NOT NULL UNIQUE
);

CREATE TABLE scan_usage (
  id uuid PRIMARY KEY,
  family_id text NOT NULL REFERENCES scan_customers,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed boolean NOT NULL DEFAULT false
);
CREATE INDEX scans_by_family ON scan_usage (family_id, started_at);
