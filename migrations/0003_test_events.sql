ALTER TABLE screening_results ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK(is_test IN (0,1));
ALTER TABLE workflow_events ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0 CHECK(is_test IN (0,1));
CREATE INDEX idx_results_test ON screening_results(is_test,id);
CREATE INDEX idx_events_test ON workflow_events(is_test,id);
