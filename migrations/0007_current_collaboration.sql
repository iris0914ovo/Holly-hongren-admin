CREATE TABLE current_collaborations (
  store_creator_id TEXT PRIMARY KEY REFERENCES store_creators(id),
  country TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  commission TEXT NOT NULL DEFAULT '',
  product_url TEXT NOT NULL DEFAULT '',
  shipping_completed_on TEXT,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);
CREATE INDEX idx_current_collaborations_retention ON current_collaborations(shipping_completed_on) WHERE address <> '';
