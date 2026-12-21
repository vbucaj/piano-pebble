-- Family identity exists before the parent first opens Checkout.
ALTER TABLE scan_customers ALTER COLUMN customer_id DROP NOT NULL;
ALTER TABLE scan_usage ADD COLUMN prepaid boolean NOT NULL DEFAULT false;

-- One row per server-created Checkout Session. Only paid rows grant credits.
CREATE TABLE scan_packs (
  session_id text PRIMARY KEY,
  family_id text NOT NULL REFERENCES scan_customers,
  price_id text NOT NULL,
  credits integer NOT NULL CHECK (credits > 0),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','paid','expired'))
);
CREATE INDEX packs_by_family ON scan_packs (family_id,state);
