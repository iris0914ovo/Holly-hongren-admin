CREATE TABLE historical_collaborations (
  normalized_url TEXT PRIMARY KEY,
  original_url TEXT NOT NULL,
  handle TEXT NOT NULL,
  store_slug TEXT REFERENCES stores(slug),
  sales_amount REAL,
  source TEXT NOT NULL,
  imported_at TEXT NOT NULL,
  is_test INTEGER NOT NULL DEFAULT 0 CHECK(is_test IN (0,1))
);
CREATE INDEX idx_collaborations_store ON historical_collaborations(store_slug,normalized_url);
