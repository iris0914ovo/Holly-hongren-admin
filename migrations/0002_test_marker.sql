ALTER TABLE creators ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK(is_test IN (0,1));
ALTER TABLE store_creators ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK(is_test IN (0,1));
ALTER TABLE imports ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK(is_test IN (0,1));
ALTER TABLE users ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK(is_test IN (0,1));
CREATE INDEX idx_creators_test ON creators(is_test,id);
CREATE INDEX idx_store_creators_test ON store_creators(is_test,id);
CREATE INDEX idx_imports_test ON imports(is_test,id);
CREATE INDEX idx_users_test ON users(is_test,subject);
