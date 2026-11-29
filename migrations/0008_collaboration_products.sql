CREATE TABLE collaboration_products (
  store_creator_id TEXT NOT NULL REFERENCES store_creators(id),
  slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 3),
  product_url TEXT NOT NULL DEFAULT '',
  decision TEXT NOT NULL DEFAULT '' CHECK(decision IN ('','approved','change_requested','legacy')),
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  PRIMARY KEY(store_creator_id,slot)
);
INSERT INTO collaboration_products(store_creator_id,slot,product_url,decision,updated_at,updated_by)
SELECT store_creator_id,1,product_url,'legacy',updated_at,updated_by FROM current_collaborations WHERE product_url<>'';
