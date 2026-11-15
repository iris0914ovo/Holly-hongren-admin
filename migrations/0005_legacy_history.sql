CREATE TABLE legacy_history (
  store_slug TEXT NOT NULL REFERENCES stores(slug),
  normalized_url TEXT NOT NULL,
  original_url TEXT NOT NULL,
  first_seen_at TEXT,
  last_reported_at TEXT,
  contact_status TEXT NOT NULL,
  source TEXT,
  imported_at TEXT NOT NULL,
  is_test INTEGER NOT NULL DEFAULT 0 CHECK(is_test IN (0,1)),
  PRIMARY KEY(store_slug,normalized_url)
);
CREATE INDEX idx_legacy_store ON legacy_history(store_slug,last_reported_at);
